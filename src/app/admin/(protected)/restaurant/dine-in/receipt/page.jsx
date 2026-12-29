import { notFound } from "next/navigation";
import { requireBusinessAccess } from "@/lib/auth/require-admin";
import { formatCurrency } from "@/lib/utils";
import { PrintButton } from "@/features/dining/print-button";
export default async function Page({ searchParams }) {
  const { id } = await searchParams;
  const { supabase, business } = await requireBusinessAccess("restaurant");
  const { data: s } = await supabase
    .from("dining_sessions")
    .select(
      "*,restaurant_tables(number),dining_order_rounds(submitted_at,dining_order_items(name_snapshot,unit_price,regular_unit_price,offer_title,quantity,note))",
    )
    .eq("id", id)
    .eq("business_id", business.id)
    .eq("status", "closed")
    .maybeSingle();
  if (!s) notFound();
  return (
    <article className="dining-receipt">
      <h1>Yellow Girl Food Hut</h1>
      <p>{"FH-" + String(s.order_number).padStart(6, "0")}</p>
      <h2>Invoice #{s.receipt_number}</h2>
      <p>
        Table {s.billed_table ?? s.restaurant_tables.number} · {s.waiter_name}
      </p>
      <p>{new Date(s.closed_at).toLocaleString("en-GB", { timeZone: "Asia/Colombo" })}</p>
      {s.customer_phone && <p>{s.customer_phone}</p>}
      <table>
        <thead>
          <tr>
            <th>Dish</th>
            <th>Qty</th>
            <th>Unit</th>
            <th>Amount</th>
          </tr>
        </thead>
        <tbody>
          {s.dining_order_rounds
            .flatMap((r) => r.dining_order_items)
            .map((i, n) => (
              <tr key={n}>
                <td>
                  {i.name_snapshot}
                  {i.offer_title && <small className="block">{i.offer_title}</small>}
                  {i.note && <small>{i.note}</small>}
                </td>
                <td>{i.quantity}</td>
                <td>{Number(i.unit_price).toFixed(2)}</td>
                <td>{Number(i.quantity * i.unit_price).toFixed(2)}</td>
              </tr>
            ))}
        </tbody>
      </table>
      <strong>Total {formatCurrency(s.total)}</strong>
      <PrintButton />
    </article>
  );
}
