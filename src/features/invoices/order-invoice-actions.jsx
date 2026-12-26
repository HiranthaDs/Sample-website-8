"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function OrderInvoiceActions({ business, order, canIssue, invoice }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const router = useRouter();
  async function issue(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const total = new FormData(event.currentTarget).get("total") || "";
    try {
      const response = await fetch(`/api/admin/${business}/invoices`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order: order.id, total }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      router.refresh();
    } catch (cause) {
      setMessage(cause.message);
    } finally {
      setBusy(false);
    }
  }
  if (invoice?.document_type === "invoice") return null;
  if (!canIssue) return <p>Order management permission is required to issue a document.</p>;
  return (
    <form className="invoice-order-options" onSubmit={issue}>
      <label>
        Agreed order total, LKR{invoice ? "" : " (optional)"}
        <input
          name="total"
          required={Boolean(invoice)}
          inputMode="decimal"
          pattern="[0-9]{1,10}([.][0-9]{1,2})?"
          defaultValue={order.final_agreed_total ?? ""}
          disabled={busy}
        />
      </label>
      <p>
        Leave blank to issue a pro forma estimate. Enter the agreed total to issue a final invoice.
        Saved documents preserve their original details.
      </p>
      <button className="reception-button" disabled={busy}>
        {busy ? "Saving document…" : invoice ? "Issue final invoice" : "Generate saved invoice"}
      </button>
      <p role="alert">{message}</p>
    </form>
  );
}
