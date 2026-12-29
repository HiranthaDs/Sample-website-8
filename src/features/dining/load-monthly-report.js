import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { monthlySummary } from "./monthly-summary";
import { canReadMonthlyReport } from "./report-access";

const basicVisit =
  "id,waiter_id,waiter_name,status,opened_at,closed_at,total,receipt_number,restaurant_tables(number)";
const webFields =
  "id,reference,created_at,status,estimated_total,fulfillment_type,requested_for,special_instructions";
async function pages(makeQuery) {
  const rows = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await makeQuery()
      .order("id")
      .range(offset, offset + 499);
    if (error) throw Object.assign(new Error("Report query failed"), { code: error.code });
    rows.push(...data);
    if (data.length < 500) return rows;
  }
}

export async function loadMonthlyReport(admin, period, requestedPage, waiter) {
  const { business, supabase } = admin;
  if (!canReadMonthlyReport(admin, business.id)) throw new Error("Manager access required");
  const { start, end } = period;
  const scoped = (table, fields) =>
    supabase.from(table).select(fields).eq("business_id", business.id);
  const inPeriod = (q, col) => q.gte(col, start).lt(col, end);
  async function dining(visitFields) {
    const visits = () => scoped("dining_sessions", visitFields);
    return Promise.all([
      pages(() =>
        visits().or(
          `and(opened_at.gte.${start},opened_at.lt.${end}),and(closed_at.gte.${start},closed_at.lt.${end})`,
        ),
      ),
      pages(() =>
        inPeriod(
          scoped(
            "dining_order_rounds",
            `id,waiter_id,waiter_name,dining_sessions!inner(${visitFields})`,
          ),
          "submitted_at",
        ),
      ),
    ]);
  }
  const [[visits, rounds], online, roster] = await Promise.all([
    dining(basicVisit + ",order_number,source,origin_order").catch((error) => {
      if (!["42703", "PGRST204"].includes(error.code)) throw error;
      return dining(basicVisit);
    }),
    pages(() => inPeriod(scoped("orders", webFields).eq("order_type", "restaurant"), "created_at")),
    pages(() =>
      createAdminClient()
        .from("business_memberships")
        .select(
          "id,user_id,profiles!business_memberships_user_id_fkey(display_name),roles!inner(code)",
        )
        .eq("business_id", business.id)
        .eq("roles.code", "restaurant_waiter")
        .lt("created_at", end),
    ),
  ]);
  const summary = monthlySummary({ visits, rounds, online, roster, start, end });
  const waiterId = summary.staff.some((s) => s.id === waiter) ? waiter : "";
  const taken = new Set(
    rounds.filter((r) => r.waiter_id === waiterId).map((r) => r.dining_sessions.id),
  );
  const filtered = waiterId
    ? summary.ledger.filter(
        (e) => e.kind === "session" && (e.record.waiter_id === waiterId || taken.has(e.record.id)),
      )
    : summary.ledger;
  const pageCount = Math.max(1, Math.ceil(filtered.length / 20));
  const page = Math.max(1, Math.min(pageCount, Number.parseInt(requestedPage, 10) || 1));
  const entries = filtered.slice((page - 1) * 20, page * 20);
  const visitsOnPage = entries.filter((e) => e.kind === "session").map((e) => e.record.id);
  const webIds = entries
    .map((e) => (e.kind === "web" ? e.record.id : e.record.origin_order))
    .filter(Boolean);
  const [details, webDetails] = await Promise.all([
    visitsOnPage.length
      ? pages(() =>
          scoped(
            "dining_order_rounds",
            "id,session_id,waiter_name,status,submitted_at,dining_order_items(id,name_snapshot,quantity,unit_price,regular_unit_price,offer_title,note)",
          )
            .in("session_id", visitsOnPage)
            .order("submitted_at"),
        )
      : [],
    webIds.length
      ? pages(() =>
          scoped(
            "orders",
            webFields +
              ",order_items(id,item_name_snapshot,variant_name_snapshot,quantity,unit_price,line_total,instructions)",
          ).in("id", webIds),
        )
      : [],
  ]);
  const web = new Map(webDetails.map((o) => [o.id, o]));
  return {
    ...summary,
    waiterId,
    orderCount: filtered.length,
    entries: entries.map(({ record, kind }) => ({
      record,
      kind,
      rounds: details.filter((r) => r.session_id === record.id),
      web: web.get(kind === "web" ? record.id : record.origin_order),
    })),
    pageCount,
    page,
  };
}
