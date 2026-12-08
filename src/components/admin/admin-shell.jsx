import "./studio.css";
import {
  BedDouble,
  ChevronDown,
  CircleUserRound,
  Heart,
  LayoutDashboard,
  Menu,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import Link from "next/link";

import { Logo } from "@/components/brand/logo";
import { LogoutButton } from "@/components/admin/logout-button";
import { OrderAlerts } from "@/components/admin/order-alerts";

const coreNavigation = [{ href: "/admin", label: "Overview", icon: LayoutDashboard }];

const businessNavigation = [
  {
    href: "/admin/restaurant",
    label: "Food Hut",
    icon: UtensilsCrossed,
    color: "bg-[var(--restaurant)]",
  },
  { href: "/admin/villa", label: "Villa", icon: BedDouble, color: "bg-[var(--villa)]" },
  { href: "/admin/cosmetics", label: "Cosmetics", icon: Heart, color: "bg-[var(--cosmetics)]" },
];

export function AdminShell({ children, profile, isSuperAdmin, memberships }) {
  const allowedBusinessCodes = new Set(
    (memberships ?? []).map((membership) => membership.businesses?.code).filter(Boolean),
  );
  const visibleBusinessNavigation = isSuperAdmin
    ? businessNavigation
    : businessNavigation.filter((item) => allowedBusinessCodes.has(item.href.split("/").at(-1)));

  const mobileNav = [
    { href: "/admin", label: "Home", icon: LayoutDashboard },
    ...visibleBusinessNavigation,
    { href: "/admin/profile", label: "More", icon: Menu },
  ];

  return (
    <div className="studio-shell min-h-svh pb-20 lg:pb-0">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 flex-col bg-[var(--ink)] text-white lg:flex">
        <div className="flex min-h-20 items-center border-b border-white/10 px-5">
          <Logo href="/admin" className="text-white [&_span]:text-white" />
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          <p className="px-3 pb-2 text-[0.68rem] font-bold tracking-[0.16em] text-white/35 uppercase">
            Workspace
          </p>
          <nav className="grid gap-1" aria-label="Admin navigation">
            {coreNavigation.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-white/70 hover:bg-white/10 hover:text-white"
                >
                  <Icon className="size-4" aria-hidden="true" /> {item.label}
                </Link>
              );
            })}
          </nav>
          <p className="mt-7 px-3 pb-2 text-[0.68rem] font-bold tracking-[0.16em] text-white/35 uppercase">
            Businesses
          </p>
          <nav className="grid gap-1" aria-label="Business workspaces">
            {visibleBusinessNavigation.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-white/70 hover:bg-white/10 hover:text-white"
                >
                  <span className={`grid size-7 place-items-center rounded-lg ${item.color}`}>
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  {item.label}
                </Link>
              );
            })}
          </nav>
          {isSuperAdmin && (
            <>
              <p className="mt-7 px-3 pb-2 text-[0.68rem] font-bold tracking-[0.16em] text-white/35 uppercase">
                Owner controls
              </p>
              <nav className="grid gap-1">
                <Link
                  href="/admin/users"
                  className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-white/70 hover:bg-white/10 hover:text-white"
                >
                  <Users className="size-4" /> Administrators
                </Link>
              </nav>
            </>
          )}
        </div>
        <div className="border-t border-white/10 p-4">
          <Link
            href="/admin/profile"
            className="mb-1 flex min-h-12 items-center gap-3 rounded-xl px-3 hover:bg-white/10"
          >
            <span className="grid size-9 place-items-center rounded-full bg-[var(--brand)] text-[var(--ink)]">
              <CircleUserRound className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">
                {profile?.display_name || "Administrator"}
              </span>
              <span className="block truncate text-xs text-white/45">{profile?.email}</span>
            </span>
            <ChevronDown className="size-4 text-white/35" />
          </Link>
          <LogoutButton />
        </div>
      </aside>

      <div className="lg:pl-72">
        <header className="sticky top-0 z-30 border-b border-black/8 bg-white/90 backdrop-blur-xl lg:hidden">
          <div className="flex min-h-16 items-center justify-between px-4">
            <Logo href="/admin" compact />
            <details className="relative">
              <summary className="grid size-11 cursor-pointer list-none place-items-center rounded-full border border-[var(--line)] [&::-webkit-details-marker]:hidden">
                <Menu className="size-5" />
                <span className="sr-only">Open admin menu</span>
              </summary>
              <div className="absolute top-14 right-0 w-72 rounded-2xl border border-[var(--line)] bg-[var(--ink)] p-3 text-white shadow-xl">
                {visibleBusinessNavigation.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="block rounded-xl px-4 py-3 font-semibold hover:bg-white/10"
                  >
                    {item.label}
                  </Link>
                ))}
                {isSuperAdmin && (
                  <Link
                    href="/admin/users"
                    className="block rounded-xl px-4 py-3 font-semibold hover:bg-white/10"
                  >
                    Administrators
                  </Link>
                )}
                <Link
                  href="/admin/profile"
                  className="block rounded-xl px-4 py-3 font-semibold hover:bg-white/10"
                >
                  Profile & security
                </Link>
                <LogoutButton />
              </div>
            </details>
          </div>
        </header>
        <main id="main-content" className="min-h-svh p-4 sm:p-6 lg:p-8 xl:p-10">
          {(isSuperAdmin || allowedBusinessCodes.has("restaurant")) && <OrderAlerts />}
          {children}
        </main>
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 grid border-t border-black/10 bg-white/96 px-[max(0.5rem,env(safe-area-inset-left))] pb-[max(0.35rem,env(safe-area-inset-bottom))] backdrop-blur-xl lg:hidden"
        style={{ gridTemplateColumns: `repeat(${mobileNav.length}, minmax(0, 1fr))` }}
        aria-label="Mobile admin navigation"
      >
        {mobileNav.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl text-[0.7rem] font-semibold text-[var(--muted)] hover:bg-black/5 hover:text-[var(--ink)]"
            >
              <Icon className="size-5" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
