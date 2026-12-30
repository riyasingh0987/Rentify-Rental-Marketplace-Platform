"use client";

import {
  ArrowLeft,
  ArrowUpRight,
  Boxes,
  CalendarDays,
  ChartNoAxesCombined,
  CircleUserRound,
  ClipboardList,
  Heart,
  LayoutDashboard,
  LogOut,
  PackageCheck,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { SessionUser } from "@/lib/api-client";

export type WorkspaceMode = "customer" | "owner" | "admin";
export type WorkspaceTab = "overview" | "bookings" | "saved" | "listings" | "requests" | "members";

const navigation: Record<WorkspaceMode, { id: WorkspaceTab; label: string; icon: typeof LayoutDashboard }[]> = {
  customer: [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "bookings", label: "My rentals", icon: CalendarDays },
    { id: "saved", label: "Saved things", icon: Heart },
  ],
  owner: [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "listings", label: "My listings", icon: Boxes },
    { id: "requests", label: "Rental requests", icon: ClipboardList },
  ],
  admin: [
    { id: "overview", label: "Overview", icon: ChartNoAxesCombined },
    { id: "listings", label: "Listing review", icon: PackageCheck },
    { id: "bookings", label: "All bookings", icon: CalendarDays },
    { id: "members", label: "Members", icon: UsersRound },
  ],
};

const workspaceNames: Record<WorkspaceMode, string> = {
  customer: "Your rentals",
  owner: "Owner studio",
  admin: "Marketplace admin",
};

type Props = {
  mode: WorkspaceMode;
  user: SessionUser;
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  onSignOut: () => void;
  children: ReactNode;
};

export function PortalFrame({ mode, user, activeTab, onTabChange, onSignOut, children }: Props) {
  return (
    <main className="portal-layout">
      <aside className="portal-sidebar">
        <Link className="brand portal-brand" href="/" aria-label="Rentify home">
          <span className="brand-mark">r.</span><span>rentify</span>
        </Link>
        <div className="portal-workspace-label">YOUR WORKSPACE</div>
        <div className="portal-workspace-name">
          <span className="portal-mode-icon">
            {mode === "admin" ? <ShieldCheck size={17} /> : <CircleUserRound size={17} />}
          </span>
          <span>{workspaceNames[mode]}<small>{mode === "admin" ? "Administration" : "Rentify member"}</small></span>
        </div>
        <nav className="portal-nav" aria-label={`${workspaceNames[mode]} navigation`}>
          {navigation[mode].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={`portal-nav-item ${activeTab === id ? "active" : ""}`}
              onClick={() => onTabChange(id)}
              aria-current={activeTab === id ? "page" : undefined}
            >
              <Icon size={17} strokeWidth={1.8} />{label}
            </button>
          ))}
        </nav>
        <div className="portal-sidebar-bottom">
          <Link className="portal-back-link" href="/"><ArrowLeft size={15} /> Back to Rentify</Link>
          <button className="portal-user-card" onClick={onSignOut}>
            <span className="portal-avatar">{user.name.slice(0, 1).toUpperCase()}</span>
            <span className="portal-user-meta"><strong>{user.name}</strong><small>{user.email}</small></span>
            <LogOut size={15} />
          </button>
        </div>
      </aside>
      <section className="portal-main">
        <header className="portal-topbar">
          <span>{workspaceNames[mode]}</span>
          <div className="portal-topbar-links">
            {mode !== "admin" && <Link className="portal-mode-switch" href={mode === "customer" ? "/owner" : "/customer"}>{mode === "customer" ? "Owner studio" : "Renter space"}</Link>}
            <Link href="/" className="portal-store-link">Visit storefront <ArrowUpRight size={14} /></Link>
          </div>
        </header>
        <div className="portal-content">{children}</div>
      </section>
    </main>
  );
}
