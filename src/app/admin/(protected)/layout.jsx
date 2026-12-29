import { CosmeticsOrderNotification } from "@/features/cosmetics/order-notification";
import { RouteFrame } from "@/components/admin/route-frame";
import { AdminShell } from "@/components/admin/admin-shell";
import { requireAdmin } from "@/lib/auth/require-admin";
import Link from "next/link";
import { LogoutButton } from "@/components/admin/logout-button";
import { InstallAppButton } from "@/components/admin/admin-app";

export const metadata = { title: "Administration", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }) {
  const admin = await requireAdmin();
  if (admin.memberships.every((m) => m.roles?.code === "restaurant_waiter")) {
    return (
      <div className="waiter-workspace">
        <header>
          <Link className="waiter-brand" href="/admin/restaurant/dine-in">
            Food Hut
          </Link>
          <details className="waiter-account">
            <summary>Account menu</summary>
            <nav aria-label="Waiter account">
              <Link href="/admin/profile">My account</Link>
              <InstallAppButton />
              <LogoutButton />
            </nav>
          </details>
        </header>
        <main id="main-content">{children}</main>
      </div>
    );
  }

  return (
    <RouteFrame
      shell={
        <AdminShell
          profile={admin.profile}
          isSuperAdmin={admin.isSuperAdmin}
          memberships={admin.memberships}
        >
          <CosmeticsOrderNotification />
          {children}
        </AdminShell>
      }
    >
      {children}
    </RouteFrame>
  );
}
