import { publicImageUrl } from "@/features/editorial/admin-data";
import Link from "next/link";
import { requireBusinessAccess } from "@/lib/auth/require-admin";
import { DiningDesk } from "@/features/dining/desk";
import { TicketQueue } from "@/features/dining/ticket-queue";
import { loadTickets } from "@/features/dining/load-tickets";
import { WorkspaceNav } from "@/components/admin/workspace-nav";
import { workspaceConfig } from "@/lib/admin/workspace-config";
export default async function Page({ searchParams }) {
  const query = await searchParams;
  const cashierView = query?.cashier === "1";
  const admin = await requireBusinessAccess("restaurant");
  const { business, supabase } = admin;
  const roles = admin.memberships
    .filter((m) => m.business_id === business.id)
    .map((m) => m.roles?.code);
  const manager =
    admin.isSuperAdmin ||
    roles.some((r) => ["business_admin", "operations_staff", "restaurant_cashier"].includes(r));
  if (!manager && !roles.includes("restaurant_waiter"))
    return <p>Table service access required.</p>;
  const channel = query?.channel;
  const [ready, currentVisits, menu] = await Promise.all([
    loadTickets(supabase, business.id, "ready"),
    supabase
      .from("dining_sessions")
      .select(
        "id,order_number,source,origin_order,receipt_number,status,revision,waiter_name,restaurant_tables(number),dining_order_rounds(id,round_number,submitted_at,status,dining_order_items(id,preparation,name_snapshot,quantity,unit_price))",
      )
      .eq("business_id", business.id)
      .is("removed_from_list_by", null)
      .in("source", ["dine_in", "online"].includes(channel) ? [channel] : ["dine_in", "online"])
      .eq("status", ["closed", "void"].includes(query?.view) ? query.view : "open")
      .order("opened_at"),
    supabase
      .from("catalog_items")
      .select(
        "id,name,regular_price,promotional_price,sku,short_description,editorial_images,catalog_categories(name)",
      )
      .eq("business_id", business.id)
      .eq("publication_status", "published")
      .eq("availability_status", "available")
      .order("name"),
  ]);
  let visits = currentVisits;
  const legacySchema = ["42703", "PGRST204"].includes(visits.error?.code);
  if (legacySchema) {
    visits = await supabase
      .from("dining_sessions")
      .select(
        "id,status,receipt_number,revision,waiter_name,restaurant_tables(number),dining_order_rounds(id,status,dining_order_items(id,name_snapshot,quantity,unit_price))",
      )
      .eq("business_id", business.id)
      .is("removed_from_list_by", null)
      .eq("status", ["closed", "void"].includes(query?.view) ? query.view : "open")
      .order("opened_at");
  }
  return (
    <div>
      {legacySchema && (
        <p role="status">
          Shared FH tracking and individual kitchen items will become available after the workspace
          database update.
        </p>
      )}
      {manager && (
        <header className="settings-page-heading">
          <h1>{cashierView ? "Table service" : "My tables"}</h1>
        </header>
      )}
      {manager && !cashierView && (
        <WorkspaceNav
          workspace={workspaceConfig.restaurant}
          businessCode="restaurant"
          section="dine-in"
        />
      )}
      {(admin.isSuperAdmin || roles.includes("business_admin")) && (
        <Link className="settings-section-button" href="/admin/restaurant/dine-in/waiters">
          Add waiter
        </Link>
      )}
      {visits.error || menu.error ? (
        <p role="alert">
          Table service could not load. Check the Food Hut database migration and reload.
        </p>
      ) : (
        <>
          {manager && (
            <Link
              className="settings-section-button"
              href="/admin/restaurant/kitchen"
              target="_blank"
              rel="noopener"
            >
              Open kitchen in new window
            </Link>
          )}
          <DiningDesk
            userId={admin.userId}
            visits={visits.data}
            dishes={menu.data.map(({ editorial_images, ...dish }) => ({
              ...dish,
              image: publicImageUrl(supabase, editorial_images?.[0]),
              category: dish.catalog_categories?.name,
            }))}
            manager={manager}
            searchTerm={query?.q ?? ""}
            view={query?.view ?? "open"}
          />
          {(manager || query?.view === "ready") &&
            (ready.error ? (
              <p role="alert">Collection queue unavailable.</p>
            ) : (
              <TicketQueue tickets={ready.tickets} />
            ))}
        </>
      )}
    </div>
  );
}
