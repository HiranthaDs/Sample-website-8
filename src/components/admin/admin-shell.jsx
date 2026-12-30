import Image from "next/image";
import Link from "next/link";
import { CircleUserRound, History, LayoutGrid, PanelsTopLeft, Users } from "lucide-react";
import { workspaceConfig } from "@/lib/admin/workspace-config";
import { websiteSections } from "@/features/editorial/config";
import { AdminNavLink, WorkspaceFinder } from "./workspace-navigation";
import { SectionIcon } from "./settings-row";
import { InstallAppButton } from "./admin-app";
import { LogoutButton } from "./logout-button";
import { OrderAlerts } from "./order-alerts";

const workspaceLinks = [
  { href: "/admin", label: "Overview", icon: "overview" },
  { href: "/admin/activity", label: "Activity log", icon: "activity" },
  { href: "/admin/profile", label: "Profile & security", icon: "profile" },
];
export function AdminShell({ children, profile, isSuperAdmin, memberships }) {
  const canAccounts =
    isSuperAdmin ||
    memberships.some(
      (m) => m.businesses?.code === "restaurant" && m.roles?.code === "business_admin",
    );
  const allowed = new Set(memberships.map((row) => row.businesses?.code));
  const businesses = Object.entries(workspaceConfig).filter(
    ([code]) => isSuperAdmin || allowed.has(code),
  );
  const groups = [
    {
      label: "Workspace",
      entries: [
        ...workspaceLinks,
        ...(canAccounts ? [{ label: "Accounts", href: "/admin/users", icon: "users" }] : []),
      ],
    },
    ...businesses.map(([code, config]) => ({
      label: config.name,
      entries: [
        { label: "Overview", icon: code, href: "/admin/" + code },
        ...config.modules
          .filter((row) => row.slug !== "activity")
          .map((row) => ({
            label: row.label,
            icon: row.slug,
            href: "/admin/" + code + "/" + row.slug,
            keywords: row.description,
          })),
        ...websiteSections(code).map(([kind, label]) => ({
          label: kind === "hero" ? "Homepage slideshow" : label,
          icon: kind,
          href: "/admin/" + code + "/" + kind,
          keywords: "website images photos",
        })),
      ],
    })),
  ];
  return (
    <div className="studio-shell settings-shell">
      <aside className="settings-rail">
        <Link className="workspace-wordmark" href="/admin">
          <span>Y</span>Yellow Girl
        </Link>
        <div className="settings-rail-scroll">
          <h2>Workspace</h2>
          <nav aria-label="Workspace">
            {workspaceLinks.map((link) => (
              <AdminNavLink key={link.href} href={link.href}>
                <SectionIcon name={link.icon} />
                {link.label}
              </AdminNavLink>
            ))}
          </nav>
          <h2>Businesses</h2>
          <nav aria-label="Business workspaces">
            {businesses.map(([code, b]) => (
              <AdminNavLink key={code} href={"/admin/" + code}>
                <Image
                  alt=""
                  width={32}
                  height={30}
                  style={{ objectFit: "contain" }}
                  src={"/brands/" + code + ".webp"}
                />
                {b.name}
              </AdminNavLink>
            ))}
          </nav>
          {canAccounts && (
            <>
              <h2>Access</h2>
              <AdminNavLink href="/admin/users">
                <Users size={20} />
                Accounts
              </AdminNavLink>
            </>
          )}
        </div>
        <div className="settings-rail-foot">
          <InstallAppButton />
          <LogoutButton />
        </div>
      </aside>
      <div className="settings-body">
        <header className="settings-bar">
          <Link className="workspace-wordmark" href="/admin">
            <span>Y</span>Workspace
          </Link>
          <WorkspaceFinder groups={groups} />
          <AdminNavLink
            className="settings-account"
            href="/admin/profile"
            aria-label="Your profile"
          >
            <CircleUserRound size={22} />
            <span>{profile?.display_name || "Your profile"}</span>
          </AdminNavLink>
        </header>
        <main id="main-content">
          {(isSuperAdmin || allowed.has("restaurant")) && <OrderAlerts />}
          {children}
        </main>
      </div>
      <nav className="settings-dock" aria-label="Mobile admin navigation">
        <AdminNavLink href="/admin">
          <LayoutGrid />
          Overview
        </AdminNavLink>
        <AdminNavLink href="/admin/activity">
          <History />
          Activity
        </AdminNavLink>
        <AdminNavLink href="/admin/profile">
          <CircleUserRound />
          Account
        </AdminNavLink>
        {isSuperAdmin && (
          <AdminNavLink href="/admin/users">
            <PanelsTopLeft />
            Access
          </AdminNavLink>
        )}
      </nav>
    </div>
  );
}
