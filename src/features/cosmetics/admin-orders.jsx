"use client";
import { DeleteEntry } from "@/components/admin/delete-entry";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
export function CosmeticsOrders({ orders, error, canDelete }) {
  const router = useRouter();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  useEffect(() => {
    const t = setInterval(() => {
      if (!document.hidden) router.refresh();
    }, 20000);
    return () => clearInterval(t);
  }, [router]);
  async function update(id, status) {
    setBusy(id);
    try {
      const res = await fetch("/api/admin/cosmetics/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      router.refresh();
      setNotice("Payment status saved.");
    } catch (e) {
      setNotice(e.message);
    } finally {
      setBusy("");
    }
  }
  return (
    <section>
      <h1 className="text-3xl font-bold">Cosmetics orders</h1>
      <p role="status">{notice}</p>
      {error && (
        <p role="alert">Orders require the Cosmetics database update and order permissions.</p>
      )}
      {orders.map((o) => (
        <article className="my-5 rounded-xl border p-5" key={o.id}>
          <h2>
            {o.reference} - {o.customer_name_snapshot}
          </h2>
          <p>
            {o.customer_phone_snapshot} - {o.secondary_phone} - {o.customer_email_snapshot}
          </p>
          <p>{o.delivery_address}</p>
          <p>{o.special_instructions}</p>
          <p>
            {o.payment_method} - LKR {o.estimated_total}
          </p>
          <ul>
            {o.order_items?.map((l) => (
              <li key={l.id}>
                {l.quantity} - {l.item_name_snapshot} {l.variant_name_snapshot} - {l.line_total}
              </li>
            ))}
          </ul>
          <label>
            Payment status{" "}
            <select
              aria-label={"Payment status for " + o.reference}
              disabled={busy === o.id}
              value={o.payment_status}
              onChange={(e) => update(o.id, e.target.value)}
            >
              <option value="pending">Pending</option>
              <option value="paid">Fully paid</option>
              <option value="cod">COD</option>
            </select>
          </label>
          <Link
            className="settings-section-button"
            href={"/admin/cosmetics/invoices?order=" + o.id}
          >
            Invoice - Print - Share
          </Link>
          {canDelete && (
            <DeleteEntry code="cosmetics" table="orders" label={o.reference} id={o.id} />
          )}
        </article>
      ))}
    </section>
  );
}
