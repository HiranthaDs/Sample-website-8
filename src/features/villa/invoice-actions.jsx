"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function InvoiceActions({ inquiry, issued, canFinalize = false }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function issue() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/villa/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inquiry }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      router.refresh();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="invoice-actions">
      <Link className="reception-button" href="/admin/villa/bookings">
        Back to bookings
      </Link>
      {!issued && (
        <button className="reception-button" onClick={issue} disabled={busy}>
          {busy ? "Generating..." : "Generate saved invoice"}
        </button>
      )}
      {canFinalize && (
        <button className="reception-button" disabled={busy} onClick={issue}>
          Generate final invoice
        </button>
      )}
      <p role="alert">{message}</p>
    </div>
  );
}
