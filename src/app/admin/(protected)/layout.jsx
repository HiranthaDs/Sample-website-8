import { AdminShell } from "@/components/admin/admin-shell";
import { requireAdmin } from "@/lib/auth/require-admin";

export const metadata = { title: "Administration", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }) {
  const admin = await requireAdmin();

  return (
    <AdminShell
      profile={admin.profile}
      isSuperAdmin={admin.isSuperAdmin}
      memberships={admin.memberships}
    >
      {children}
    </AdminShell>
  );
}
