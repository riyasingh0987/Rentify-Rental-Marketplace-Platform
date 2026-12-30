"use client";

import dynamic from "next/dynamic";
import {
  Camera,
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Headphones,
  Heart,
  House,
  Laptop,
  MapPin,
  Menu,
  Search,
  ShieldCheck,
  Sparkles,
  Tent,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useScrollMotion } from "@/hooks/use-scroll-motion";
import { ApiRequestError, apiRequest, type ProductRecord } from "@/lib/api-client";
import {
  categories,
  formatRupees,
  rentalItems,
  type Category,
  type RentalItem,
} from "@/lib/catalog";

const cities = ["Bengaluru", "Mumbai", "Hyderabad", "Pune"];
const categoryIcons = [Camera, Laptop, Tent, House, Headphones];
const HeroScene = dynamic(() => import("@/components/hero-scene"), {
  ssr: false,
});

function daysBetween(start: string, end: string) {
  if (!start || !end) return 0;
  const first = new Date(`${start}T00:00:00`).getTime();
  const last = new Date(`${end}T00:00:00`).getTime();
  return Math.max(0, Math.ceil((last - first) / 86_400_000) + 1);
}

export default function Home() {
  const router = useRouter();
  const rootRef = useRef<HTMLElement>(null);
  const [query, setQuery] = useState("");
  const [location, setLocation] = useState("");
  const [category, setCategory] = useState<Category>("All");
  const [wishlisted, setWishlisted] = useState<string[]>([]);
  const [savedOnly, setSavedOnly] = useState(false);
  const [selectedItem, setSelectedItem] = useState<RentalItem | null>(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sortBy, setSortBy] = useState("Recommended");
  const [liveItems, setLiveItems] = useState<RentalItem[]>([]);
  const [catalogError, setCatalogError] = useState("");
  const [wishlistError, setWishlistError] = useState("");
  const [bookingError, setBookingError] = useState("");
  const [bookingMessage, setBookingMessage] = useState("");
  const [bookingBusy, setBookingBusy] = useState(false);
  useScrollMotion(rootRef);

  useEffect(() => {
    let active = true;
    apiRequest<{ products: ProductRecord[] }>("/api/products?limit=40")
      .then(({ products }) => {
        if (!active) return;
        const mapped = products.map<RentalItem>((product) => {
          const categoryByProduct: Record<string, RentalItem["category"]> = {
            Electronics: "Tech",
            Cameras: "Cameras",
            Computers: "Tech",
            Gaming: "Tech",
            Home: "Home",
            Music: "Audio",
            Sports: "Outdoors",
            Travel: "Outdoors",
            Tools: "Outdoors",
            Other: "Tech",
          };
          return {
            id: product._id,
            name: product.title,
            category: categoryByProduct[product.category] ?? "Tech",
            pricePerDay: product.pricePerDay,
            location: `${product.neighborhood}, ${product.city}`,
            owner:
              typeof product.owner === "object" && product.owner
                ? product.owner.name
                : "Rentify member",
            image:
              product.imageUrl ||
              "https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?auto=format&fit=crop&w=1000&q=85",
            imageAlt: product.title,
            color: "#e5e7df",
            isLive: true,
            securityDeposit: product.securityDeposit,
            description: product.description,
          };
        });
        setLiveItems(mapped);
        setCatalogError("");
      })
      .catch((error: unknown) => {
        if (!active) return;
        setCatalogError(
          error instanceof Error
            ? `Live listings are unavailable right now. ${error.message}`
            : "Live listings are unavailable right now.",
        );
      });

    apiRequest<{ products: ProductRecord[] }>("/api/wishlist")
      .then(({ products }) => {
        if (active) setWishlisted(products.map((product) => product._id));
      })
      .catch((error: unknown) => {
        if (!active || (error instanceof ApiRequestError && error.status === 401)) return;
        setWishlistError(
          error instanceof Error ? error.message : "Saved listings could not be loaded.",
        );
      });

    return () => {
      active = false;
    };
  }, []);

  const allItems = useMemo(() => [...liveItems, ...rentalItems], [liveItems]);
  const filteredItems = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const normalizedLocation = location.trim().toLowerCase();
    const matches = allItems.filter((item) => {
      const matchesQuery =
        !normalizedQuery ||
        `${item.name} ${item.category} ${item.location}`
          .toLowerCase()
          .includes(normalizedQuery);
      const matchesLocation =
        !normalizedLocation ||
        item.location.toLowerCase().includes(normalizedLocation);
      const matchesCategory = category === "All" || item.category === category;
      const matchesSaved = !savedOnly || wishlisted.includes(item.id);
      return matchesQuery && matchesLocation && matchesCategory && matchesSaved;
    });

    if (sortBy === "Price: low to high") {
      return matches.sort((a, b) => a.pricePerDay - b.pricePerDay);
    }
    return matches;
  }, [allItems, category, location, query, savedOnly, sortBy, wishlisted]);

  async function toggleWishlist(item: RentalItem) {
    setWishlistError("");
    const isSaved = wishlisted.includes(item.id);
    if (item.isLive) {
      try {
        const result = await apiRequest<{ products: ProductRecord[] }>(
          `/api/wishlist/${item.id}`,
          { method: isSaved ? "DELETE" : "PUT" },
        );
        setWishlisted(result.products.map((product) => product._id));
      } catch (error) {
        if (error instanceof ApiRequestError && error.status === 401) {
          router.push("/login?next=/customer");
          return;
        }
        setWishlistError(error instanceof Error ? error.message : "Could not update saved listings.");
      }
      return;
    }

    setWishlisted((current) =>
      isSaved ? current.filter((savedId) => savedId !== item.id) : [...current, item.id],
    );
  }

  function openItem(item: RentalItem) {
    setStartDate("");
    setEndDate("");
    setBookingError("");
    setBookingMessage("");
    setSelectedItem(item);
  }

  async function requestBooking() {
    if (!selectedItem?.isLive) return;
    if (!startDate || !endDate || rentalDays < 1) {
      setBookingError("Choose a return date after your pick-up date.");
      return;
    }
    setBookingBusy(true);
    setBookingError("");
    try {
      await apiRequest("/api/bookings", {
        method: "POST",
        body: JSON.stringify({
          productId: selectedItem.id,
          startDate,
          endDate,
        }),
      });
      setBookingMessage("Request sent. Check your renter workspace for updates. No payment has been taken.");
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 401) {
        router.push("/login?next=/customer");
      } else {
        setBookingError(error instanceof Error ? error.message : "Could not send this rental request.");
      }
    } finally {
      setBookingBusy(false);
    }
  }

  function runSearch() {
    document.getElementById("rentals")?.scrollIntoView({ behavior: "smooth" });
  }

  const rentalDays = daysBetween(startDate, endDate);

  useEffect(() => {
    if (!selectedItem) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setSelectedItem(null);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [selectedItem]);

  return (
    <main ref={rootRef}>
      <div className="scroll-progress" aria-hidden="true" />
      <header className="site-header">
        <a className="brand" href="#" aria-label="Rentify home">
          <span className="brand-mark">r.</span>
          <span>rentify</span>
        </a>
        <nav className={`main-nav ${mobileMenuOpen ? "is-open" : ""}`}>
          <a href="#rentals" onClick={() => setMobileMenuOpen(false)}>
            Explore
          </a>
          <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)}>
            How it works
          </a>
          <a href="#community" onClick={() => setMobileMenuOpen(false)}>
            For owners
          </a>
        </nav>
        <div className="header-actions">
          <button
            className="saved-link"
            onClick={() => {
              setCategory("All");
              setQuery("");
              setLocation("");
              setSavedOnly((current) => !current);
              document
                .getElementById("rentals")
                ?.scrollIntoView({ behavior: "smooth" });
            }}
            aria-label={`${savedOnly ? "Show all items" : "Show saved items"}, ${wishlisted.length} saved`}
            aria-pressed={savedOnly}
          >
            {savedOnly ? "Showing saved" : "Saved"} <span className="saved-count">{wishlisted.length}</span>
          </button>
          <a className="saved-link sign-in-link" href="/login">Sign in</a>
          <a className="button button-dark header-cta" href="/owner">
            For owners <ArrowUpRight size={15} strokeWidth={1.8} />
          </a>
          <button
            className="mobile-menu-button"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </header>

      <section className="hero">
        <motion.div
          className="hero-copy"
          initial="hidden"
          animate="visible"
          variants={{
            hidden: {},
            visible: { transition: { staggerChildren: 0.13, delayChildren: 0.12 } },
          }}
        >
          <motion.div
            className="eyebrow"
            variants={{
              hidden: { opacity: 0, y: 12 },
              visible: { opacity: 1, y: 0, transition: { duration: 0.55 } },
            }}
          >
            <span /> THE BETTER WAY TO BORROW
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay: 0.18 }}
          >
            Good things
            <br />
            are <em>meant to be</em>
            <br />
            shared.
          </motion.h1>
          <motion.p
            variants={{
              hidden: { opacity: 0, y: 12 },
              visible: { opacity: 1, y: 0, transition: { duration: 0.55 } },
            }}
          >
            The camera for your next trip. The gear for your next big idea.
            Find what you need, right around the corner.
          </motion.p>
          <motion.a
            href="#rentals"
            className="hero-link"
            whileHover={{ x: 5 }}
            transition={{ type: "spring", stiffness: 280, damping: 20 }}
          >
            Find your next favourite <ArrowDown size={16} />
          </motion.a>
          <motion.div
            className="hero-proof"
            variants={{
              hidden: { opacity: 0, y: 12 },
              visible: { opacity: 1, y: 0, transition: { duration: 0.55 } },
            }}
          >
            <div className="avatar-stack" aria-hidden="true">
              <span>A</span><span>M</span><span>R</span><span>S</span>
            </div>
            <p><strong>A little more local.</strong><br />A lot less buying.</p>
          </motion.div>
        </motion.div>
        <motion.div
          className="hero-art"
          role="img"
          aria-label="A thoughtfully styled camera, ready for a weekend away"
          initial={{ opacity: 0, x: 22, scale: 0.985 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1], delay: 0.25 }}
        >
          <div className="hero-image" />
          <div className="hero-3d"><HeroScene /></div>
          <div className="hero-note">
            <span className="note-icon"><Sparkles size={16} /></span>
            <span><strong>Good finds, close by</strong><small>Shared by your neighbourhood</small></span>
            <ArrowUpRight size={17} />
          </div>
          <span className="hero-image-caption">A new perspective, for a little while.</span>
          <span className="hero-side-label">01 / 04&nbsp;&nbsp; FINDS FOR THE CURIOUS</span>
        </motion.div>
        <div className="hero-bottom">
          <span>THOUGHTFULLY RENTED, LOCALLY LOVED</span>
          <span className="hero-scroll">SCROLL TO EXPLORE <ArrowDown size={14} /></span>
        </div>
      </section>

      <section className="search-wrap scroll-reveal" aria-label="Search rentals">
        <form
          className="search-bar"
          onSubmit={(event) => {
            event.preventDefault();
            setSavedOnly(false);
            runSearch();
          }}
        >
          <label className="search-field search-what">
            <span className="field-icon"><Search size={17} /></span>
            <span className="field-content">
              <span className="field-label">What are you looking for?</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Camera, projector, tent..."
              />
            </span>
          </label>
          <label className="search-field search-where">
            <span className="field-icon"><MapPin size={17} /></span>
            <span className="field-content">
              <span className="field-label">Where</span>
              <select value={location} onChange={(event) => setLocation(event.target.value)}>
                <option value="">Anywhere nearby</option>
                {cities.map((city) => <option key={city} value={city}>{city}</option>)}
              </select>
            </span>
            <ChevronDown className="select-chevron" size={14} />
          </label>
          <button className="button button-lime search-button" type="submit">
            <Search size={16} /> Find a rental
          </button>
        </form>
        <div className="search-assurance">
          <span><ShieldCheck size={14} /> Neighbours, not strangers</span>
          <span>Thoughtful things, ready when you are</span>
        </div>
      </section>

      <section className="category-strip scroll-reveal" aria-label="Browse by category">
        <div className="section-kicker">A GOOD PLACE TO START</div>
        <div className="category-list">
          {categories.slice(1).map((item, index) => {
            const Icon = categoryIcons[index];
            return (
            <button
              key={item}
              className={`category-item ${category === item ? "is-selected" : ""}`}
              onClick={() => {
                setCategory(category === item ? "All" : item);
                setSavedOnly(false);
                document.getElementById("rentals")?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              <span className={`category-symbol category-symbol-${index + 1}`}><Icon size={16} strokeWidth={1.7} /></span>
              <span>{item}</span>
              <ArrowUpRight size={14} />
            </button>
            );
          })}
        </div>
      </section>

      <section className="rentals-section" id="rentals">
        <div className="section-heading scroll-reveal">
          <div>
            <div className="section-kicker">THE NEIGHBOURHOOD EDIT</div>
            <h2 className="text-reveal">Worth a little <em>borrow.</em></h2>
            <p className="section-description">
              Lovely things, shared by people nearby. Pick one for the day, the weekend, or however long you need.
            </p>
            <p className="catalog-note">
              {liveItems.length} approved community listing{liveItems.length === 1 ? "" : "s"} · preview items are clearly marked
            </p>
          </div>
          <label className="sort-control">
            <span>Sort by</span>
            <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
              <option>Recommended</option>
              <option>Price: low to high</option>
            </select>
            <ChevronDown size={14} />
          </label>
        </div>

        <div className="active-filters">
          {categories.map((item) => (
            <button
              key={item}
              className={`filter-chip ${category === item ? "active" : ""}`}
              onClick={() => { setCategory(item); setSavedOnly(false); }}
            >
              {item}
            </button>
          ))}
          {(query || location) && (
            <button className="clear-filters" onClick={() => { setQuery(""); setLocation(""); }}>
              Clear search <X size={13} />
            </button>
          )}
          {savedOnly && <span className="saved-filter-label">Showing saved items</span>}
        </div>
        {catalogError && <p className="catalog-error" role="status">{catalogError}</p>}
        {wishlistError && <p className="catalog-error" role="alert">{wishlistError}</p>}

        {filteredItems.length ? (
          <div className="product-grid">
            {filteredItems.map((item) => (
              <motion.article
                className="product-card"
                key={item.id}
                whileHover={{ y: -5 }}
                transition={{ type: "spring", stiffness: 320, damping: 24 }}
              >
                <button
                  className="product-image-button"
                  onClick={() => openItem(item)}
                  aria-label={`View ${item.name}`}
                >
                  <span
                    className="product-image"
                    style={{ backgroundColor: item.color, backgroundImage: `url("${item.image}")` }}
                    role="img"
                    aria-label={item.imageAlt}
                  />
                  <span className="product-badge">{item.isLive ? "Neighbour listing" : "Preview item"}</span>
                </button>
                <button
                  className={`wishlist-button ${wishlisted.includes(item.id) ? "is-saved" : ""}`}
                  onClick={() => void toggleWishlist(item)}
                  aria-label={`${wishlisted.includes(item.id) ? "Remove" : "Add"} ${item.name} ${wishlisted.includes(item.id) ? "from" : "to"} saved items`}
                  aria-pressed={wishlisted.includes(item.id)}
                >
                  <Heart size={17} fill={wishlisted.includes(item.id) ? "currentColor" : "none"} />
                </button>
                <button className="product-info" onClick={() => openItem(item)}>
                  <span className="product-category">{item.category}</span>
                  <span className="product-name-row">
                    <span className="product-name">{item.name}</span>
                  </span>
                  <span className="product-location"><MapPin size={12} /> {item.location}</span>
                  <span className="product-price"><strong>{formatRupees(item.pricePerDay)}</strong> / day <span className="price-divider">·</span> Shared by {item.owner}</span>
                </button>
              </motion.article>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <span className="empty-icon"><Search size={21} /></span>
            <h3>{savedOnly && wishlisted.length === 0 ? "Nothing saved yet." : "No finds just yet."}</h3>
            <p>{savedOnly && wishlisted.length === 0 ? "Tap the heart on anything you would like to come back to." : "Try a different search or open up the map to more of the neighbourhood."}</p>
            <button className="button button-dark" onClick={() => { setQuery(""); setLocation(""); setCategory("All"); setSavedOnly(false); }}>
              Show everything
            </button>
          </div>
        )}
        <div className="browse-more">
          <span>More good things are finding their way here.</span>
          <span className="browse-count">{filteredItems.length} finds · {liveItems.length} live listings</span>
        </div>
      </section>

      <section className="manifesto" id="how-it-works">
        <div className="manifesto-image" role="img" aria-label="A sunlit living room with thoughtfully chosen furniture" />
        <div className="manifesto-copy scroll-reveal">
          <div className="section-kicker">LESS STUFF. MORE STORIES.</div>
          <h2 className="text-reveal">Keep the moment.<br /><em>Skip the clutter.</em></h2>
          <p>
            Some things are made for a moment, not a lifetime. Rentify brings good people and useful things together, so you can make more of the days that matter.
          </p>
          <div className="how-steps">
            <div><span>01</span><p><strong>Find your thing</strong><small>Search what you need, close to home.</small></p><ArrowRight size={16} /></div>
            <div><span>02</span><p><strong>Make it yours, for a bit</strong><small>Choose your dates and meet your neighbour.</small></p><ArrowRight size={16} /></div>
            <div><span>03</span><p><strong>Pass the good on</strong><small>Return it ready for its next story.</small></p><Check size={16} /></div>
          </div>
          <a href="#rentals" className="text-link">Find something to borrow <ArrowUpRight size={16} /></a>
        </div>
      </section>

      <section className="owner-banner" id="community">
        <div className="owner-banner-mark">r.</div>
        <div className="scroll-reveal">
          <div className="section-kicker">YOUR CUPBOARD HAS POTENTIAL</div>
          <h2 className="text-reveal">Good things deserve<br />to get <em>out there.</em></h2>
          <p>That camera between trips. The drill you used once. Give the good stuff another life, right here in your neighbourhood.</p>
        </div>
        <a href="#rentals" className="button button-lime">Browse local finds <ArrowUpRight size={16} /></a>
        <span className="owner-scribble" aria-hidden="true">↗</span>
      </section>

      <section className="trust-row" id="trust">
        <div className="trust-intro scroll-reveal">
          <div className="section-kicker">BUILT ON A LITTLE TRUST</div>
          <h2 className="text-reveal">Good neighbours<br />make it <em>work.</em></h2>
        </div>
        <div className="trust-point scroll-reveal">
          <span><ShieldCheck size={19} /></span>
          <h3>People, not profiles</h3>
          <p>Build trust through thoughtful handovers and real conversations.</p>
        </div>
        <div className="trust-point scroll-reveal">
          <span><MapPin size={19} /></span>
          <h3>Close to home</h3>
          <p>Find useful things around your corner, not across the country.</p>
        </div>
        <div className="trust-point scroll-reveal">
          <span><Heart size={19} /></span>
          <h3>Use more, waste less</h3>
          <p>Make better use of what we already have, together.</p>
        </div>
      </section>

      <footer className="site-footer">
        <div className="footer-top">
          <a className="brand footer-brand" href="#" aria-label="Rentify home"><span className="brand-mark">r.</span><span>rentify</span></a>
          <p>Own less. Experience more.<br />A little more local, a lot less buying.</p>
          <a href="#rentals" className="footer-explore">Explore rentals <ArrowUpRight size={15} /></a>
        </div>
        <div className="footer-bottom">
          <span>© 2026 RENTIFY. MADE FOR SHARING.</span>
          <span>Currently finding our feet in Bengaluru, Mumbai, Hyderabad & Pune.</span>
          <a href="#trust">A little about trust <ArrowUpRight size={13} /></a>
        </div>
      </footer>

      <AnimatePresence>
      {selectedItem && (
        <motion.div
          className="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelectedItem(null);
          }}
        >
          <motion.section
            className="rental-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
            initial={{ opacity: 0, y: 18, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.99 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            <button className="modal-close" onClick={() => setSelectedItem(null)} aria-label="Close item details"><X size={20} /></button>
            <div
              className="modal-image"
              role="img"
              aria-label={selectedItem.imageAlt}
              style={{ backgroundColor: selectedItem.color, backgroundImage: `url("${selectedItem.image}")` }}
            />
            <div className="modal-content">
              <span className="product-category">{selectedItem.category} · {selectedItem.location}</span>
              <h2 id="modal-title">{selectedItem.name}</h2>
              <p className="modal-owner">Shared by {selectedItem.owner} <span>·</span> {selectedItem.location}</p>
              <p className="modal-description">{selectedItem.description ?? "A lovely local find, looked after by its owner and ready for your next plan. Choose your dates to see a rental estimate."}</p>
              <div className="date-fields">
                <label>Pick-up date<input type="date" value={startDate} min={new Date().toISOString().slice(0, 10)} onChange={(event) => setStartDate(event.target.value)} /></label>
                <label>Return date<input type="date" value={endDate} min={startDate || new Date().toISOString().slice(0, 10)} onChange={(event) => setEndDate(event.target.value)} /></label>
              </div>
              <div className="quote-row">
                <span>{startDate && endDate && rentalDays === 0 ? "Return date must follow pick-up" : rentalDays ? `${rentalDays} ${rentalDays === 1 ? "day" : "days"} · estimated rental` : `${formatRupees(selectedItem.pricePerDay)} per day`}</span>
                <strong>{startDate && endDate && rentalDays === 0 ? "—" : formatRupees(selectedItem.pricePerDay * Math.max(rentalDays, 1))}</strong>
              </div>
              <p className="quote-note">
                {selectedItem.isLive
                  ? `Estimate only. The ${formatRupees(selectedItem.securityDeposit ?? 0)} deposit is not collected here.`
                  : "Illustrative preview only. This sample item cannot be booked."}
              </p>
              {bookingError && <p className="booking-feedback error" role="alert">{bookingError}</p>}
              {bookingMessage && <p className="booking-feedback success" role="status">{bookingMessage}</p>}
              <button
                className="button button-dark modal-action"
                disabled={selectedItem.isLive && (bookingBusy || Boolean(bookingMessage))}
                onClick={() => selectedItem.isLive ? void requestBooking() : setSelectedItem(null)}
              >
                {bookingBusy ? "Sending request…" : bookingMessage ? "Request sent" : selectedItem.isLive ? "Request to rent" : "Close preview"}
                {bookingMessage ? <Check size={16} /> : <ArrowRight size={16} />}
              </button>
            </div>
          </motion.section>
        </motion.div>
      )}
      </AnimatePresence>
    </main>
  );
}
