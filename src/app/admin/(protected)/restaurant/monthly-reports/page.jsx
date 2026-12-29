import Link from "next/link";
import { notFound } from "next/navigation";
import { requireBusinessAccess } from "@/lib/auth/require-admin";
import { formatCurrency } from "@/lib/utils";
import { canReadMonthlyReport } from "@/features/dining/report-access";
import { reportMonth } from "@/features/dining/monthly-summary";
import { loadMonthlyReport } from "@/features/dining/load-monthly-report";

const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Colombo",
  dateStyle: "medium",
  timeStyle: "short",
});
function date(value) {
  return clock.format(new Date(value));
}
function OrderDetails({ entry }) {
  const { record, kind, rounds, web } = entry;
  const table = record.restaurant_tables?.number;
  const id = record.order_number
    ? "FH-" + String(record.order_number).padStart(6, "0")
    : web?.reference || (table ? "Table " + table : record.reference);
  return (
    <details className="report-order">
      <summary>
        <strong>{id}</strong> · {record.status}
        <span>
          {kind === "web" || record.source === "online" ? "Online" : "Dine in"}
          {table && !id.startsWith("Table ") && " · Table " + table} ·{" "}
          {date(record.opened_at ?? record.created_at)}
        </span>
      </summary>
      {record.waiter_name && <p>Assigned to {record.waiter_name}</p>}
      {web && (
        <>
          <p>
            {web.reference} · {web.fulfillment_type} · Requested {date(web.created_at)}
          </p>
          {web.requested_for && <p>Requested for {date(web.requested_for)}</p>}
          {web.special_instructions && <p>{web.special_instructions}</p>}
        </>
      )}
      {rounds.map((r, index) => (
        <section key={r.id}>
          <h3>
            Round {index + 1} · {r.waiter_name}
          </h3>
          <p>
            {date(r.submitted_at)} · {r.status}
          </p>
          <ul>
            {r.dining_order_items.map((i) => (
              <li key={i.id}>
                <strong>
                  {i.quantity} × {i.name_snapshot}
                </strong>{" "}
                · {formatCurrency(i.unit_price)} each ·{" "}
                {formatCurrency((i.quantity * Math.round(i.unit_price * 100)) / 100)}
                {i.offer_title && (
                  <small>
                    {i.offer_title} · Regular {formatCurrency(i.regular_unit_price)}
                  </small>
                )}
                {i.note && <small>{i.note}</small>}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {kind === "web" && (
        <>
          <ul>
            {web?.order_items.map((i) => (
              <li key={i.id}>
                <strong>
                  {i.quantity} × {i.item_name_snapshot}
                </strong>{" "}
                {i.variant_name_snapshot} · {formatCurrency(i.line_total)}
                {i.instructions && <small>{i.instructions}</small>}
              </li>
            ))}
          </ul>
          <p>Estimated total · {formatCurrency(record.estimated_total)}</p>
        </>
      )}
      {kind === "session" && (
        <p>
          {record.closed_at ? "Closed " + date(record.closed_at) : "Order value"} ·{" "}
          {formatCurrency(
            record.total ??
              rounds.reduce(
                (sum, r) =>
                  sum +
                  r.dining_order_items.reduce(
                    (subtotal, i) => subtotal + i.quantity * Math.round(i.unit_price * 100),
                    0,
                  ),
                0,
              ) / 100,
          )}
        </p>
      )}
      {record.receipt_number && (
        <Link href={"/admin/restaurant/dine-in/receipt?id=" + record.id}>
          View invoice #{record.receipt_number}
        </Link>
      )}
    </details>
  );
}
export default async function MonthlyReports({ searchParams }) {
  const admin = await requireBusinessAccess("restaurant");
  if (!canReadMonthlyReport(admin, admin.business.id)) notFound();
  const query = await searchParams;
  const period = reportMonth(query.month);
  const result = await loadMonthlyReport(admin, period, query.page, query.waiter).catch(() => null);
  const base = "?month=" + period.month;
  return (
    <div className="monthly-dining-report">
      <Link href="/admin/restaurant">← Food Hut</Link>
      <h1>Monthly reports</h1>
      <form>
        <label>
          Business month
          <input type="month" name="month" required defaultValue={period.month} />
        </label>
        <button>Show month</button>
      </form>
      {!result ? (
        <p role="alert">Could not load the complete report. Refresh to try again.</p>
      ) : (
        <>
          <section>
            <h2>Closed bills</h2>
            <strong>{formatCurrency(result.salesMinor / 100)}</strong> · {result.bills} invoices
            <p>Bills closed during this month in Sri Lanka.</p>
          </section>
          <section>
            <h2>Waiter activity</h2>
            <p>
              Rounds count toward the person who took them. Closed bills count toward the assigned
              waiter.
            </p>
            {result.staff.length ? (
              <ul>
                {result.staff.map((w) => (
                  <li key={w.id}>
                    <Link href={base + "&waiter=" + w.id + "#orders"}>{w.name}</Link>
                    <span>
                      {w.rounds} rounds · {w.bills} bills · {formatCurrency(w.salesMinor / 100)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p>No waiters recorded for this month.</p>
            )}
          </section>
          <section id="orders">
            <h2>
              {result.waiterId
                ? "Orders · " + result.staff.find((w) => w.id === result.waiterId).name
                : "All orders"}{" "}
              ({result.orderCount})
            </h2>
            {result.waiterId && <Link href={base + "#orders"}>Show all orders</Link>}
            <p>
              Includes online requests, tables opened or billed, and rounds taken during the month.
            </p>
            {result.entries.map((entry) => (
              <OrderDetails key={entry.record.id} entry={entry} />
            ))}
            {!result.entries.length && <p>No orders in this view.</p>}
            {result.pageCount > 1 && (
              <nav aria-label="Report pages">
                {[
                  ["Previous", result.page - 1],
                  ["Next", result.page + 1],
                ].map(
                  ([label, n]) =>
                    n > 0 &&
                    n <= result.pageCount && (
                      <Link
                        key={label}
                        href={base + "&waiter=" + result.waiterId + "&page=" + n + "#orders"}
                      >
                        {label}
                      </Link>
                    ),
                )}
                <span>
                  Page {result.page} of {result.pageCount}
                </span>
              </nav>
            )}
          </section>
        </>
      )}
    </div>
  );
}
