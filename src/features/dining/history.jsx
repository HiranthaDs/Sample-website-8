import Link from "next/link";
import { formatCurrency } from "@/lib/utils";
export async function DiningHistory({ db, business, page }) {
  const index = Math.max(0, Math.min(100000, Number.parseInt(page, 10) || 0));
  const { data, error } = await db
    .from("dining_sessions")
    .select("id,customer_phone,customers(full_name),receipt_number,total,closed_at,billed_table")
    .eq("status", "closed")
    .eq("business_id", business)
    .order("closed_at", { ascending: false })
    .order("id")
    .range(index * 25, index * 25 + 25);
  return (
    <section className="dining-desk">
      <h2>Customer dining history</h2>
      {error ? (
        <p>Could not load dining history.</p>
      ) : (
        <>
          {!data.length && <p>No closed orders on this page.</p>}
          {data.slice(0, 25).map((s) => (
            <Link key={s.id} href={"/admin/restaurant/dine-in/receipt?id=" + s.id}>
              {s.customers?.full_name ?? "Walk-in guest"} {s.customer_phone} · Table{" "}
              {s.billed_table} · Bill #{s.receipt_number} · {formatCurrency(s.total)}
            </Link>
          ))}
          {index > 0 && <Link href={"?diningPage=" + (index - 1)}>Previous bills</Link>}
          {data.length > 25 && <Link href={"?diningPage=" + (index + 1)}>More bills</Link>}
        </>
      )}
    </section>
  );
}
