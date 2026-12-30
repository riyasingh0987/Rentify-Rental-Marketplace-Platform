"use client";

import {
  ArrowUpRight,
  Check,
  CircleAlert,
  PackagePlus,
  Plus,
  RefreshCw,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ApiRequestError,
  apiRequest,
  formatDate,
  formatMoney,
  personName,
  productRecord,
  type BookingRecord,
  type ProductRecord,
  type SessionUser,
} from "@/lib/api-client";
import {
  PortalFrame,
  type WorkspaceMode,
  type WorkspaceTab,
} from "@/components/portal-frame";

type CustomerPanelData = {
  stats: { bookings: number; upcoming: number; active: number; completedRentalValue: number };
  bookings: BookingRecord[];
  wishlist: ProductRecord[];
};
type OwnerPanelData = {
  stats: {
    listings: number;
    pendingReview: number;
    pendingRequests: number;
    activeRentals: number;
    completedRentalValue: number;
  };
  products: ProductRecord[];
  bookings: BookingRecord[];
};
type AdminPanelData = {
  stats: {
    users: number;
    products: number;
    bookings: number;
    pendingListings: number;
    pendingBookings: number;
  };
  recentUsers: AdminUser[];
  products: ProductRecord[];
  bookings: BookingRecord[];
  users: AdminUser[];
};
type AdminUser = {
  _id: string;
  name: string;
  email: string;
  role: "member" | "admin";
  isActive: boolean;
  createdAt: string;
};
type PanelData = CustomerPanelData | OwnerPanelData | AdminPanelData;
type ProductFormState = {
  title: string;
  description: string;
  category: string;
  brand: string;
  condition: string;
  pricePerDay: string;
  securityDeposit: string;
  minDays: string;
  maxDays: string;
  city: string;
  neighborhood: string;
  imageUrl: string;
};

function isOwnerPanelData(data: PanelData | null): data is OwnerPanelData {
  return data !== null && "products" in data && "pendingRequests" in data.stats;
}

function isAdminPanelData(data: PanelData | null): data is AdminPanelData {
  return data !== null && "recentUsers" in data && "users" in data;
}

const initialProduct: ProductFormState = {
  title: "",
  description: "",
  category: "Cameras",
  brand: "",
  condition: "good",
  pricePerDay: "",
  securityDeposit: "0",
  minDays: "1",
  maxDays: "30",
  city: "",
  neighborhood: "",
  imageUrl: "",
};

const headings: Record<WorkspaceMode, Partial<Record<WorkspaceTab, [string, string]>>> = {
  customer: {
    overview: ["YOUR RENTIFY", "A little space for your plans."],
    bookings: ["YOUR RENTALS", "Every plan, in one place."],
    saved: ["GOOD FINDS", "Things you would like to come back to."],
  },
  owner: {
    overview: ["OWNER STUDIO", "Your things, doing more."],
    listings: ["YOUR INVENTORY", "A thoughtful little collection."],
    requests: ["INCOMING", "Requests from around your neighbourhood."],
  },
  admin: {
    overview: ["MARKETPLACE", "The whole picture, clearly."],
    listings: ["LISTING REVIEW", "Keep the marketplace considered."],
    bookings: ["BOOKING ACTIVITY", "A clear view of marketplace rentals."],
    members: ["COMMUNITY", "The people making this work."],
  },
};

function ErrorNotice({ children }: { children: ReactNode }) {
  return (
    <div className="portal-notice error" role="alert">
      <CircleAlert size={16} /> <span>{children}</span>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  return <span className={`status-badge status-${status}`}>{status.replaceAll("_", " ")}</span>;
}

function EmptyPanel({ title, description }: { title: string; description: string }) {
  return (
    <div className="portal-empty">
      <PackagePlus size={23} strokeWidth={1.5} />
      <strong>{title}</strong>
      <p>{description}</p>
    </div>
  );
}

function Metric({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note: string;
}) {
  return (
    <article className="portal-metric">
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{note}</small>
    </article>
  );
}

export function WorkspacePage({ mode }: { mode: WorkspaceMode }) {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [data, setData] = useState<PanelData | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("overview");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showProductForm, setShowProductForm] = useState(false);
  const [productForm, setProductForm] = useState<ProductFormState>(initialProduct);

  const refresh = useCallback(async () => {
    setError("");
    try {
      const session = await apiRequest<{ user: SessionUser }>("/api/auth/me");
      setUser(session.user);
      if (mode === "admin" && session.user.role !== "admin") {
        router.replace("/customer");
        return;
      }

      if (mode === "customer") {
        setData(await apiRequest<CustomerPanelData>("/api/dashboard/customer"));
      } else if (mode === "owner") {
        setData(await apiRequest<OwnerPanelData>("/api/dashboard/owner"));
      } else {
        const [dashboard, listings, bookings, members] = await Promise.all([
          apiRequest<Omit<AdminPanelData, "products" | "bookings" | "users">>("/api/dashboard/admin"),
          apiRequest<{ products: ProductRecord[] }>("/api/products/admin/review"),
          apiRequest<{ bookings: BookingRecord[] }>("/api/bookings/admin/all"),
          apiRequest<{ users: AdminUser[] }>("/api/dashboard/admin/users?limit=100"),
        ]);
        setData({
          ...dashboard,
          products: listings.products,
          bookings: bookings.bookings,
          users: members.users,
        });
      }
    } catch (requestError) {
      if (requestError instanceof ApiRequestError && requestError.status === 401) {
        router.replace("/login?next=/" + mode);
      } else {
        setError(requestError instanceof Error ? requestError.message : "Could not load this workspace.");
      }
    } finally {
      setLoading(false);
    }
  }, [mode, router]);

  useEffect(() => {
    const timer = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  async function runAction(key: string, action: () => Promise<unknown>, successMessage: string): Promise<boolean> {
    setBusy(key);
    setError("");
    setNotice("");
    try {
      await action();
      setNotice(successMessage);
      await refresh();
      return true;
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "That action could not be completed.");
      return false;
    } finally {
      setBusy("");
    }
  }

  async function signOut() {
    setBusy("logout");
    setError("");
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
      router.replace("/");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not sign out.");
    } finally {
      setBusy("");
    }
  }

  async function submitProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = {
      ...productForm,
      pricePerDay: Number(productForm.pricePerDay),
      securityDeposit: Number(productForm.securityDeposit),
      minDays: Number(productForm.minDays),
      maxDays: Number(productForm.maxDays),
    };
    const saved = await runAction(
      "create-product",
      () => apiRequest("/api/products", { method: "POST", body: JSON.stringify(body) }),
      "Listing submitted for admin review.",
    );
    if (saved) {
      setProductForm(initialProduct);
      setShowProductForm(false);
    }
  }

  const customerData = data && "wishlist" in data ? data : null;
  const ownerData = isOwnerPanelData(data) ? data : null;
  const adminData = isAdminPanelData(data) ? data : null;
  const heading = headings[mode][activeTab] ?? headings[mode].overview!;

  if (loading) {
    return <main className="portal-loading"><span className="portal-loader" />Opening your Rentify workspace…</main>;
  }
  if (!user) {
    return <main className="portal-loading"><ErrorNotice>{error || "Sign in to open this workspace."}</ErrorNotice></main>;
  }

  return (
    <PortalFrame
      mode={mode}
      user={user}
      activeTab={activeTab}
      onTabChange={(tab) => { setActiveTab(tab); setError(""); setNotice(""); }}
      onSignOut={() => void signOut()}
    >
      <div className="portal-page-heading">
        <div>
          <div className="section-kicker">{heading[0]}</div>
          <h1>{heading[1]}</h1>
          <p>Welcome back, {user.name.split(" ")[0]}. Here&apos;s what&apos;s happening with your Rentify account.</p>
        </div>
        <button className="portal-icon-button" onClick={() => void refresh()} aria-label="Refresh workspace">
          <RefreshCw size={16} />
        </button>
      </div>

      {error && <ErrorNotice>{error}</ErrorNotice>}
      {notice && <div className="portal-notice success" role="status"><Check size={16} />{notice}</div>}

      {mode === "customer" && customerData && (
        <>
          {(activeTab === "overview" || activeTab === "bookings") && (
            <div className="portal-metrics">
              <Metric label="All rental requests" value={String(customerData.stats.bookings)} note="From your account" />
              <Metric label="Upcoming" value={String(customerData.stats.upcoming)} note="Requests and accepted rentals" />
              <Metric label="Currently renting" value={String(customerData.stats.active)} note="Marked active by the owner" />
              <Metric label="Completed rental value" value={formatMoney(customerData.stats.completedRentalValue)} note="Rental total, not a payment ledger" />
            </div>
          )}
          {activeTab === "saved" ? (
            <section className="portal-panel">
              <PanelTitle title="Saved things" note={`${customerData.wishlist.length} saved listing${customerData.wishlist.length === 1 ? "" : "s"}`} />
              {customerData.wishlist.length ? (
                <div className="portal-listings">
                  {customerData.wishlist.map((product) => (
                    <div className="portal-listing-row" key={product._id}>
                      <ProductThumb product={product} />
                      <div className="portal-listing-info"><strong>{product.title}</strong><span>{product.category} · {product.neighborhood}, {product.city}</span></div>
                      <span className="portal-row-price">{formatMoney(product.pricePerDay)} / day</span>
                      <button className="portal-small-button" onClick={() => void runAction(`wishlist-${product._id}`, () => apiRequest(`/api/wishlist/${product._id}`, { method: "DELETE" }), "Removed from saved things.")}>Remove</button>
                    </div>
                  ))}
                </div>
              ) : <EmptyPanel title="Your saved list is ready for a good find." description="Save active listings from the marketplace and they will show up here." />}
            </section>
          ) : activeTab === "bookings" ? (
            <BookingList bookings={customerData.bookings} mode="customer" onAction={(booking) =>
              void runAction(`booking-${booking._id}`, () => apiRequest(`/api/bookings/${booking._id}/cancel`, { method: "POST" }), "Rental request cancelled.")
            } busy={busy} />
          ) : (
            <section className="portal-panel portal-welcome-panel">
              <PanelTitle title="Your next good plan" note="A quick look at your rental activity" />
              {customerData.bookings.length ? <BookingList bookings={customerData.bookings.slice(0, 4)} mode="customer" onAction={(booking) => void runAction(`booking-${booking._id}`, () => apiRequest(`/api/bookings/${booking._id}/cancel`, { method: "POST" }), "Rental request cancelled.")} busy={busy} /> : <EmptyPanel title="No rental requests yet." description="Explore the marketplace and find a good thing to borrow nearby." />}
              <Link className="portal-inline-link" href="/#rentals">Explore local rentals <ArrowUpRight size={14} /></Link>
            </section>
          )}
        </>
      )}

      {mode === "owner" && ownerData && (
        <>
          {(activeTab === "overview" || activeTab === "listings") && (
            <div className="portal-metrics">
              <Metric label="Your listings" value={String(ownerData.stats.listings)} note="Across all listing statuses" />
              <Metric label="Awaiting review" value={String(ownerData.stats.pendingReview)} note="Visible to admins, not renters" />
              <Metric label="New requests" value={String(ownerData.stats.pendingRequests)} note="Waiting for your decision" />
              <Metric label="Completed rental value" value={formatMoney(ownerData.stats.completedRentalValue)} note="Completed rental totals, not payouts" />
            </div>
          )}
          {activeTab === "listings" && (
            <section className="portal-panel">
              <PanelTitle title="Your listings" note={`${ownerData.products.length} listing${ownerData.products.length === 1 ? "" : "s"}`}
                action={<button className="button button-dark portal-add-button" onClick={() => setShowProductForm((open) => !open)}><Plus size={15} /> Add a listing</button>}
              />
              {showProductForm && (
                <form className="listing-form" onSubmit={(event) => void submitProduct(event)}>
                  <div className="listing-form-heading"><strong>Tell us about your item</strong><button type="button" onClick={() => setShowProductForm(false)} aria-label="Close listing form"><X size={17} /></button></div>
                  <div className="listing-form-grid">
                    <label>Item name<input required minLength={3} maxLength={100} value={productForm.title} onChange={(event) => setProductForm({ ...productForm, title: event.target.value })} /></label>
                    <label>Category<select value={productForm.category} onChange={(event) => setProductForm({ ...productForm, category: event.target.value })}>{["Electronics", "Cameras", "Computers", "Gaming", "Home", "Music", "Sports", "Travel", "Tools", "Other"].map((item) => <option key={item}>{item}</option>)}</select></label>
                    <label>Brand<input maxLength={60} value={productForm.brand} onChange={(event) => setProductForm({ ...productForm, brand: event.target.value })} /></label>
                    <label>Condition<select value={productForm.condition} onChange={(event) => setProductForm({ ...productForm, condition: event.target.value })}><option value="new">New</option><option value="like_new">Like new</option><option value="good">Good</option><option value="fair">Fair</option></select></label>
                    <label>Rent per day (₹)<input required type="number" min="1" max="500000" value={productForm.pricePerDay} onChange={(event) => setProductForm({ ...productForm, pricePerDay: event.target.value })} /></label>
                    <label>Security deposit (₹)<input required type="number" min="0" max="5000000" value={productForm.securityDeposit} onChange={(event) => setProductForm({ ...productForm, securityDeposit: event.target.value })} /></label>
                    <label>Minimum days<input required type="number" min="1" max="90" value={productForm.minDays} onChange={(event) => setProductForm({ ...productForm, minDays: event.target.value })} /></label>
                    <label>Maximum days<input required type="number" min="1" max="180" value={productForm.maxDays} onChange={(event) => setProductForm({ ...productForm, maxDays: event.target.value })} /></label>
                    <label>City<input required maxLength={60} value={productForm.city} onChange={(event) => setProductForm({ ...productForm, city: event.target.value })} /></label>
                    <label>Neighbourhood<input required maxLength={80} value={productForm.neighborhood} onChange={(event) => setProductForm({ ...productForm, neighborhood: event.target.value })} /></label>
                    <label className="listing-form-wide">Image URL (optional)<input type="url" maxLength={2048} value={productForm.imageUrl} onChange={(event) => setProductForm({ ...productForm, imageUrl: event.target.value })} /></label>
                    <label className="listing-form-wide">Description<textarea required minLength={20} maxLength={3000} rows={4} value={productForm.description} onChange={(event) => setProductForm({ ...productForm, description: event.target.value })} /></label>
                  </div>
                  <p className="listing-form-note">New items go to admin review first. No payments or deposits are collected in this preview.</p>
                  <button className="button button-dark" disabled={busy === "create-product"}>{busy === "create-product" ? "Submitting…" : "Submit for review"}</button>
                </form>
              )}
              {ownerData.products.length ? (
                <div className="portal-listings">
                  {ownerData.products.map((product) => (
                    <div className="portal-listing-row" key={product._id}>
                      <ProductThumb product={product} />
                      <div className="portal-listing-info"><strong>{product.title}</strong><span>{product.category} · {product.neighborhood}, {product.city}</span></div>
                      <StatusBadge status={product.status} />
                      <span className="portal-row-price">{formatMoney(product.pricePerDay)} / day</span>
                      {["active", "paused"].includes(product.status) && <button className="portal-small-button" onClick={() => void runAction(`product-${product._id}`, () => apiRequest(`/api/products/${product._id}`, { method: "PATCH", body: JSON.stringify({ status: product.status === "active" ? "paused" : "active" }) }), product.status === "active" ? "Listing paused." : "Listing is live again.")}>{product.status === "active" ? "Pause" : "Reactivate"}</button>}
                    </div>
                  ))}
                </div>
              ) : !showProductForm && <EmptyPanel title="Start with one good thing." description="List an item you already own and let a neighbour put it to use." />}
            </section>
          )}
          {activeTab === "requests" && <BookingList bookings={ownerData.bookings} mode="owner" busy={busy} onAction={(booking, action) => {
            const status = action === "accept" ? "approved" : action === "reject" ? "rejected" : action;
            const message = status === "approved" ? "Request accepted. Coordinate payment and handover directly for now." : status === "rejected" ? "Request declined." : status === "active" ? "Rental marked as handed over." : "Rental marked completed.";
            void runAction(`booking-${booking._id}`, () => apiRequest(`/api/bookings/${booking._id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }), message);
          }} />}
          {activeTab === "overview" && (
            <section className="portal-panel">
              <PanelTitle title="A good place to pick up" note="Your live listings and incoming requests" />
              <div className="portal-overview-grid">
                <div><span className="portal-mini-label">LISTINGS NEEDING ATTENTION</span><strong>{ownerData.stats.pendingReview}</strong><button onClick={() => setActiveTab("listings")}>Review your items <ArrowUpRight size={13} /></button></div>
                <div><span className="portal-mini-label">BOOKING REQUESTS</span><strong>{ownerData.stats.pendingRequests}</strong><button onClick={() => setActiveTab("requests")}>See incoming requests <ArrowUpRight size={13} /></button></div>
              </div>
              <button className="button button-dark portal-add-button" onClick={() => { setActiveTab("listings"); setShowProductForm(true); }}><Plus size={15} /> Add a listing</button>
            </section>
          )}
        </>
      )}

      {mode === "admin" && adminData && (
        <>
          {activeTab === "overview" && (
            <>
              <div className="portal-metrics">
                <Metric label="Members" value={String(adminData.stats.users)} note="Registered marketplace accounts" />
                <Metric label="All listings" value={String(adminData.stats.products)} note="Across all review states" />
                <Metric label="Booking records" value={String(adminData.stats.bookings)} note="All recorded rental requests" />
                <Metric label="Needs review" value={String(adminData.stats.pendingListings)} note="Listings awaiting moderation" />
              </div>
              <section className="portal-panel">
                <PanelTitle title="Marketplace pulse" note="Live totals from the database" />
                <div className="portal-overview-grid">
                  <div><span className="portal-mini-label">LISTINGS TO REVIEW</span><strong>{adminData.stats.pendingListings}</strong><button onClick={() => setActiveTab("listings")}>Open review queue <ArrowUpRight size={13} /></button></div>
                  <div><span className="portal-mini-label">RENTAL REQUESTS</span><strong>{adminData.stats.pendingBookings}</strong><button onClick={() => setActiveTab("bookings")}>Review booking activity <ArrowUpRight size={13} /></button></div>
                </div>
              </section>
            </>
          )}
          {activeTab === "listings" && (
            <section className="portal-panel">
              <PanelTitle title="Listings awaiting review" note={`${adminData.products.length} in the queue`} />
              {adminData.products.length ? <div className="portal-listings">{adminData.products.map((product) => (
                <div className="portal-listing-row admin-listing-row" key={product._id}>
                  <ProductThumb product={product} />
                  <div className="portal-listing-info"><strong>{product.title}</strong><span>{product.category} · {product.neighborhood}, {product.city} · Shared by {personName(product.owner)}</span></div>
                  <span className="portal-row-price">{formatMoney(product.pricePerDay)} / day</span>
                  <button className="portal-small-button" disabled={busy === `approve-${product._id}`} onClick={() => void runAction(`approve-${product._id}`, () => apiRequest(`/api/products/admin/${product._id}/status`, { method: "PATCH", body: JSON.stringify({ status: "active" }) }), "Listing approved and visible in Explore.")}>Approve</button>
                  <button className="portal-small-button danger" disabled={busy === `reject-${product._id}`} onClick={() => void runAction(`reject-${product._id}`, () => apiRequest(`/api/products/admin/${product._id}/status`, { method: "PATCH", body: JSON.stringify({ status: "rejected" }) }), "Listing declined.")}>Decline</button>
                </div>
              ))}</div> : <EmptyPanel title="The review queue is clear." description="New owner listings will be shown here before they appear publicly." />}
            </section>
          )}
          {activeTab === "bookings" && <BookingList bookings={adminData.bookings} mode="admin" busy={busy} onAction={() => undefined} />}
          {activeTab === "members" && (
            <section className="portal-panel">
              <PanelTitle title="Marketplace members" note={`${adminData.users.length} recent accounts shown`} />
              {adminData.users.length ? <div className="portal-listings">{adminData.users.map((member) => (
                <div className="portal-listing-row member-row" key={member._id}>
                  <span className="portal-avatar">{member.name.slice(0, 1).toUpperCase()}</span>
                  <div className="portal-listing-info"><strong>{member.name}</strong><span>{member.email} · Joined {formatDate(member.createdAt)}</span></div>
                  <StatusBadge status={member.role} />
                  <StatusBadge status={member.isActive ? "active" : "suspended"} />
                  {member.role !== "admin" && <button className={`portal-small-button ${member.isActive ? "danger" : ""}`} onClick={() => void runAction(`member-${member._id}`, () => apiRequest(`/api/dashboard/admin/users/${member._id}`, { method: "PATCH", body: JSON.stringify({ isActive: !member.isActive }) }), member.isActive ? "Member suspended." : "Member restored.")}>{member.isActive ? "Suspend" : "Restore"}</button>}
                </div>
              ))}</div> : <EmptyPanel title="No member accounts yet." description="New accounts will appear here as people join." />}
            </section>
          )}
        </>
      )}
    </PortalFrame>
  );
}

function PanelTitle({ title, note, action }: { title: string; note: string; action?: ReactNode }) {
  return <div className="portal-panel-title"><div><h2>{title}</h2><p>{note}</p></div>{action}</div>;
}

function ProductThumb({ product }: { product: Pick<ProductRecord, "imageUrl"> }) {
  return product.imageUrl
    ? <img className="portal-thumb" src={product.imageUrl} alt="" />
    : <span className="portal-thumb portal-thumb-placeholder"><PackagePlus size={18} /></span>;
}

function BookingList({
  bookings,
  mode,
  onAction,
  busy,
}: {
  bookings: BookingRecord[];
  mode: "customer" | "owner" | "admin";
  onAction: (booking: BookingRecord, action: string) => void;
  busy: string;
}) {
  const title = mode === "owner" ? "Requests and rentals" : mode === "admin" ? "Marketplace booking records" : "Your rental requests";
  if (!bookings.length) {
    return <section className="portal-panel"><PanelTitle title={title} note="Live booking records" /><EmptyPanel title="Nothing on the calendar yet." description="New booking requests will appear here when someone chooses a listing." /></section>;
  }
  return (
    <section className="portal-panel">
      <PanelTitle title={title} note={`${bookings.length} record${bookings.length === 1 ? "" : "s"} · dates and totals are booking data, not payment records`} />
      <div className="portal-listings">
        {bookings.map((booking) => {
          const product = productRecord(booking.product);
          const busyKey = `booking-${booking._id}`;
          return (
            <article className="portal-booking-row" key={booking._id}>
              <ProductThumb product={product} />
              <div className="portal-listing-info">
                <strong>{product.title}</strong>
                <span>{formatDate(booking.startDate)} – {formatDate(booking.endDate)} · {booking.rentalDays} day{booking.rentalDays === 1 ? "" : "s"}</span>
                <span>{mode === "owner" ? `Requested by ${personName(booking.renter)}` : `Owner: ${personName(booking.owner)}`}</span>
              </div>
              <div className="portal-booking-total"><strong>{formatMoney(booking.rentalTotal)}</strong><small>rental estimate · deposit {formatMoney(booking.depositAmount)}</small></div>
              <StatusBadge status={booking.status} />
              {mode === "customer" && ["pending", "approved"].includes(booking.status) && <button className="portal-small-button danger" disabled={busy === busyKey} onClick={() => onAction(booking, "cancel")}>Cancel request</button>}
              {mode === "owner" && booking.status === "pending" && <div className="portal-row-actions"><button className="portal-small-button" disabled={busy === busyKey} onClick={() => onAction(booking, "accept")}>Accept</button><button className="portal-small-button danger" disabled={busy === busyKey} onClick={() => onAction(booking, "reject")}>Decline</button></div>}
              {mode === "owner" && booking.status === "approved" && <button className="portal-small-button" disabled={busy === busyKey} onClick={() => onAction(booking, "active")}>Mark handed over</button>}
              {mode === "owner" && booking.status === "active" && <button className="portal-small-button" disabled={busy === busyKey} onClick={() => onAction(booking, "completed")}>Mark returned</button>}
            </article>
          );
        })}
      </div>
    </section>
  );
}
