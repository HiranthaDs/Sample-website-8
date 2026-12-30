import { DeleteEntry } from "@/components/admin/delete-entry";
import { ChevronLeft, Database, ExternalLink } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { DiningHistory } from "@/features/dining/history";
import { WorkspaceNav } from "@/components/admin/workspace-nav";
import { Badge } from "@/components/ui/badge";
import { requireBusinessAccess } from "@/lib/auth/require-admin";
import { getWorkspaceConfig } from "@/lib/admin/workspace-config";
import { formatCurrency, formatDate } from "@/lib/utils";
import { BookingCalendar } from "@/features/villa/booking-calendar";
import { ActivityReport } from "@/features/admin/activity-report";
import { RestaurantOrderBoard } from "@/components/admin/restaurant-order-board";

async function allCalendarRows(makeQuery) {
  const data = [];
  for (let from = 0; ; from += 500) {
    const result = await makeQuery()
      .order("id")
      .range(from, from + 499);
    if (result.error) return { data: null, error: result.error };
    data.push(...result.data);
    if (result.data.length < 500) return { data, error: null };
  }
}

async function loadModuleRows(supabase, business, section) {
  if (section === "orders") {
    const result = await supabase
      .from("orders")
      .select(
        "id, reference, customer_name_snapshot, status, estimated_total, currency, created_at",
      )
      .eq("business_id", business.id)
      .is("removed_from_list_by", null)
      .order("created_at", { ascending: false })
      .limit(50);
    return (result.data ?? []).map((row) => ({
      id: row.id,
      title: row.reference,
      description: row.customer_name_snapshot,
      status: row.status,
      value: formatCurrency(row.estimated_total, row.currency),
      date: formatDate(row.created_at),
    }));
  }

  if (section === "bookings") {
    const result = await supabase
      .from("villa_bookings")
      .select(
        "id, reference, customer_name_snapshot, status, check_in, check_out, estimated_total, currency",
      )
      .eq("business_id", business.id)
      .order("created_at", { ascending: false })
      .limit(50);
    return (result.data ?? []).map((row) => ({
      id: row.id,
      title: row.reference,
      description: `${row.customer_name_snapshot} · ${formatDate(row.check_in)} to ${formatDate(row.check_out)}`,
      status: row.status,
      value: formatCurrency(row.estimated_total, row.currency),
    }));
  }

  if (section === "customers") {
    const result = await supabase
      .from("customers")
      .select("id, full_name, normalized_phone, email, status, last_inquiry_at")
      .eq("business_id", business.id)
      .is("removed_from_list_by", null)
      .order("last_inquiry_at", { ascending: false })
      .limit(50);
    return (result.data ?? []).map((row) => ({
      id: row.id,
      title: row.full_name,
      description: row.email || row.normalized_phone,
      status: row.status,
      date: formatDate(row.last_inquiry_at),
    }));
  }

  return [];
}

export async function BusinessModulePage({ businessCode, section, query = {}, embedded = false }) {
  const workspace = getWorkspaceConfig(businessCode);
  const moduleConfig = workspace?.modules.find((candidate) => candidate.slug === section);
  if (!workspace || !moduleConfig) notFound();

  const { supabase, business, isSuperAdmin, memberships } =
    await requireBusinessAccess(businessCode);
  const canDelete =
    isSuperAdmin ||
    memberships.some((m) => m.business_id === business.id && m.roles?.code === "business_admin");
  const canManageBookings =
    isSuperAdmin ||
    memberships.some(
      (membership) =>
        membership.business_id === business.id &&
        ["business_admin", "operations_staff", "restaurant_cashier"].includes(
          membership.roles?.code,
        ),
    );
  const rows = await loadModuleRows(supabase, business, section);
  let restaurantOrders =
    businessCode === "restaurant" && section === "orders"
      ? await supabase
          .from("orders")
          .select(
            "id, reference, status, customer_name_snapshot, customer_phone_snapshot, fulfillment_type, requested_for, special_instructions, delivery_address, delivery_maps_url, estimated_total, created_at",
          )
          .eq("business_id", business.id)
          .is("removed_from_list_by", null)
          .eq("order_type", "restaurant")
          .in(
            "status",
            query.view === "closed"
              ? ["completed"]
              : query.view === "void"
                ? ["cancelled", "rejected"]
                : query.view === "ready"
                  ? ["ready"]
                  : ["new", "contacted", "confirmed", "preparing", "ready"],
          )
          .order("created_at", { ascending: false })
          .limit(50)
      : null;
  if (restaurantOrders?.error?.code === "42703" || restaurantOrders?.error?.code === "PGRST204") {
    restaurantOrders = await supabase
      .from("orders")
      .select(
        "id, reference, status, customer_name_snapshot, customer_phone_snapshot, fulfillment_type, requested_for, special_instructions, estimated_total, created_at",
      )
      .eq("business_id", business.id)
      .is("removed_from_list_by", null)
      .eq("order_type", "restaurant")
      .in(
        "status",
        query.view === "closed"
          ? ["completed"]
          : query.view === "void"
            ? ["cancelled", "rejected"]
            : query.view === "ready"
              ? ["ready"]
              : ["new", "contacted", "confirmed", "preparing", "ready"],
      )
      .order("created_at", { ascending: false })
      .limit(50);
  }
  const restaurantOrderItems = restaurantOrders?.data?.length
    ? await supabase
        .from("order_items")
        .select("id, order_id, item_name_snapshot, variant_name_snapshot, quantity, line_total")
        .in(
          "order_id",
          restaurantOrders.data.map((order) => order.id),
        )
        .limit(1000)
    : null;
  if (restaurantOrders?.data?.length) {
    const { data: tracking } = await supabase
      .from("dining_sessions")
      .select("origin_order,order_number")
      .eq("business_id", business.id)
      .is("removed_from_list_by", null)
      .in(
        "origin_order",
        restaurantOrders.data.map((o) => o.id),
      );
    const numbers = new Map((tracking ?? []).map((t) => [t.origin_order, t.order_number]));
    restaurantOrders.data = restaurantOrders.data.map((o) => ({
      ...o,
      tracking_id: numbers.has(o.id) ? "FH-" + String(numbers.get(o.id)).padStart(6, "0") : null,
    }));
    if (query.q)
      restaurantOrders.data = restaurantOrders.data.filter((o) =>
        [o.reference, o.tracking_id, o.customer_name_snapshot, o.customer_phone_snapshot]
          .join(" ")
          .toLowerCase()
          .includes(String(query.q).trim().toLowerCase().slice(0, 80)),
      );
  }
  const canManageOrders =
    isSuperAdmin ||
    memberships.some(
      (membership) =>
        membership.business_id === business.id &&
        ["business_admin", "operations_staff", "restaurant_cashier"].includes(
          membership.roles?.code,
        ),
    );
  const today = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const currentMonth = `${today.find((part) => part.type === "year").value}-${today.find((part) => part.type === "month").value}`;
  const month =
    typeof query.month === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(query.month)
      ? query.month
      : currentMonth;
  const nextMonthDate = new Date(`${month}-01T00:00:00Z`);
  nextMonthDate.setUTCMonth(nextMonthDate.getUTCMonth() + 1);
  const nextMonth = nextMonthDate.toISOString().slice(0, 10);
  const calendar =
    section === "bookings"
      ? await Promise.all([
          allCalendarRows(() =>
            supabase
              .from("villa_bookings")
              .select(
                "id, inquiry_id, reference, room_type_id, inventory_unit_id, status, customer_name_snapshot, customer_phone_snapshot, customer_email_snapshot, country_of_residence, expected_arrival_time, check_in, check_out, adults, children, special_requests, final_agreed_total, estimated_total, currency",
              )
              .eq("business_id", business.id)
              .lt("check_in", nextMonth)
              .gt("check_out", `${month}-01`)
              .order("check_in"),
          ),
          allCalendarRows(() =>
            supabase
              .from("villa_inventory_blocks")
              .select("id, inventory_unit_id, blocked_range, reason, is_active")
              .eq("business_id", business.id)
              .eq("is_active", true)
              .overlaps("blocked_range", `[${month}-01,${nextMonth})`),
          ),
          allCalendarRows(() =>
            supabase
              .from("villa_inventory_units")
              .select("id, room_type_id, name, code, status")
              .eq("business_id", business.id)
              .order("name"),
          ),
          allCalendarRows(() =>
            supabase
              .from("villa_room_types")
              .select("id, name, max_adults, max_children, max_guests")
              .eq("business_id", business.id)
              .neq("publication_status", "archived")
              .order("name"),
          ),
        ])
      : null;
  return (
    <div className="mx-auto max-w-6xl">
      {!embedded && (
        <>
          {" "}
          <Link
            href={`/admin/${businessCode}`}
            className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-[var(--muted)] hover:text-[var(--ink)]"
          >
            <ChevronLeft className="size-4" /> {workspace.name} workspace
          </Link>
          <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-semibold" style={{ color: workspace.color }}>
                {workspace.name}
              </p>
              <h1 className="font-display mt-1 text-4xl font-black tracking-[-0.055em] sm:text-5xl">
                {moduleConfig.label}
              </h1>
              <p className="mt-3 max-w-2xl text-[var(--muted)]">{moduleConfig.description}</p>
            </div>
            <Link
              href={workspace.publicHref}
              target="_blank"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[var(--line)] bg-white px-5 text-sm font-bold"
            >
              Public site <ExternalLink className="size-4" />
            </Link>
          </div>
          <div className="mt-6">
            <WorkspaceNav workspace={workspace} businessCode={businessCode} section={section} />
          </div>
        </>
      )}
      {businessCode === "restaurant" && section === "customers" && (
        <DiningHistory db={supabase} business={business.id} page={query?.diningPage} />
      )}
      {section === "activity" && (
        <ActivityReport supabase={supabase} business={business} query={query} />
      )}
      {calendar?.some((result) => result.error) ? (
        <p role="alert">
          Booking data could not be loaded. Check access and the required database migrations, then
          reload.
        </p>
      ) : (
        calendar && (
          <section className="rounded-3xl border border-black/8 bg-white p-5 sm:p-7">
            <BookingCalendar
              month={month}
              bookings={calendar[0].data ?? []}
              blocks={calendar[1].data ?? []}
              units={calendar[2].data ?? []}
              rooms={calendar[3].data ?? []}
              canManage={canManageBookings}
            />
          </section>
        )
      )}
      {restaurantOrders && (
        <RestaurantOrderBoard
          orders={(restaurantOrders.data ?? []).map((order) => ({
            ...order,
            items: (restaurantOrderItems?.data ?? []).filter((item) => item.order_id === order.id),
          }))}
          canDelete={canDelete}
          canManage={canManageOrders}
        />
      )}
      {section !== "activity" && section !== "bookings" && !restaurantOrders && (
        <section className="rounded-3xl border border-black/8 bg-white p-5 sm:p-7">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Database className="size-5" />
              <h2 className="font-display text-xl font-black">Live records</h2>
            </div>
            <Badge tone="info">{rows.length} shown</Badge>
          </div>

          <div className="mt-5 grid gap-3">
            {rows.length ? (
              rows.map((row) => (
                <article
                  key={row.id}
                  className="flex flex-col gap-3 rounded-2xl border border-[var(--line)] p-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-bold">{row.title}</h3>
                    <p className="mt-1 truncate text-sm text-[var(--muted)]">{row.description}</p>
                  </div>
                  {canDelete && ["orders", "customers"].includes(section) && (
                    <DeleteEntry
                      code={businessCode}
                      table={section}
                      label={row.title}
                      id={row.id}
                    />
                  )}
                  {row.date && <p className="text-sm text-[var(--muted)]">{row.date}</p>}
                  {row.value && <p className="font-bold">{row.value}</p>}
                  {section === "orders" && (
                    <Link
                      className="reception-button"
                      href={`/admin/${businessCode}/invoices?order=${row.id}`}
                    >
                      Invoice / PDF
                    </Link>
                  )}
                  {row.status && <Badge>{row.status.replaceAll("_", " ")}</Badge>}
                </article>
              ))
            ) : (
              <div className="rounded-2xl bg-neutral-50 p-8 text-center">
                <p className="font-bold">No records yet</p>
                <p className="mt-2 text-sm text-[var(--muted)]">
                  This page is connected to the live {workspace.name} database scope and will update
                  when authorized records are added.
                </p>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
