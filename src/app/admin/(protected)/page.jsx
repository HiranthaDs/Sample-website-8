import { OverviewCatalogue } from "@/components/admin/overview-catalogue";
import { StudioOverview } from "@/components/admin/studio-overview";
import { requireAdmin } from "@/lib/auth/require-admin";
import { redirect } from "next/navigation";

export default async function AdminOverviewPage() {
  const admin = await requireAdmin();
  if (admin.memberships.every((m) => m.roles?.code === "restaurant_waiter"))
    redirect("/admin/restaurant/dine-in");
  if (admin.memberships.every((m) => m.roles?.code === "restaurant_kitchen"))
    redirect("/admin/restaurant/kitchen");
  if (admin.memberships.some((m) => m.roles?.code === "restaurant_cashier"))
    redirect("/admin/restaurant/orders");
  const { supabase, isSuperAdmin, memberships } = admin;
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

  return (
    <>
      <StudioOverview summaries={summaries} />
      <div className="mx-auto max-w-7xl">
        {visibleBusinesses.map((business) => (
          <OverviewCatalogue key={business.id} admin={admin} business={business} />
        ))}
      </div>
    </>
  );
}
