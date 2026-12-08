import { StudioOverview } from "@/components/admin/studio-overview";
import { requireAdmin } from "@/lib/auth/require-admin";

export default async function AdminOverviewPage() {
  const { supabase, isSuperAdmin, memberships } = await requireAdmin();
  const { data: businesses } = await supabase
    .from("businesses")
    .select("id, code, name")
    .order("code");

  const allowedBusinessIds = new Set(
    memberships.map((membership) => membership.business_id).filter(Boolean),
  );
  const visibleBusinesses = isSuperAdmin
    ? (businesses ?? [])
    : (businesses ?? []).filter((business) => allowedBusinessIds.has(business.id));

  const summaries = await Promise.all(
    visibleBusinesses.map(async (business) => {
      const [customers, inquiries, orders, bookings] = await Promise.all([
        supabase
          .from("customers")
          .select("id", { count: "exact", head: true })
          .eq("business_id", business.id),
        supabase
          .from("inquiries")
          .select("id", { count: "exact", head: true })
          .eq("business_id", business.id)
          .in("status", ["new", "assigned", "follow_up"]),
        supabase
          .from("orders")
          .select("id", { count: "exact", head: true })
          .eq("business_id", business.id)
          .in("status", ["new", "contacted", "confirmed", "preparing", "processing", "ready"]),
        business.code === "villa"
          ? supabase
              .from("villa_bookings")
              .select("id", { count: "exact", head: true })
              .eq("business_id", business.id)
              .in("status", ["pending", "contacted", "confirmed", "checked_in"])
          : Promise.resolve({ count: 0 }),
      ]);
      return {
        ...business,
        customers: customers.count ?? "?",
        inquiries: inquiries.count ?? "?",
        active: business.code === "villa" ? (bookings.count ?? "?") : (orders.count ?? "?"),
      };
    }),
  );

  return <StudioOverview summaries={summaries} isSuperAdmin={isSuperAdmin} />;
}
