"use client";

import { DeleteEntry } from "@/components/admin/delete-entry";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { MapPin, Phone } from "lucide-react";

const nextStatuses = {
  new: ["contacted", "confirmed", "rejected", "cancelled"],
  contacted: ["confirmed", "rejected", "cancelled"],
  confirmed: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["completed"],
};

function safeMapUrl(value) {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      ["www.google.com", "maps.google.com", "maps.app.goo.gl"].includes(url.hostname)
    );
  } catch {
    return false;
  }
}

export function RestaurantOrderBoard({ orders, canManage, canDelete }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  async function change(orderId, status) {
    setBusy(orderId);
    setError("");
    try {
      const response = await fetch("/api/admin/restaurant/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update this order.");
      router.refresh();
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy("");
    }
  }
  return (
    <section
      className="rounded-3xl border border-black/8 bg-white p-5 sm:p-7"
      aria-label="Food Hut order requests"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-2xl">Order requests</h2>
        <span className="text-sm text-[var(--muted)]">{orders.length} recent</span>
      </div>
      <p className="mt-2 text-sm text-[var(--muted)]">
        Customer requests are saved before any WhatsApp handoff. Confirm each request with the
        customer.
      </p>
      {error && (
        <p className="mt-4 rounded-lg bg-red-50 p-3 text-red-800" role="alert">
          {error}
        </p>
      )}
      <div className="mt-6 grid gap-4">
        {orders.length ? (
          orders.map((order) => (
            <article key={order.id} className="rounded-xl border border-[var(--line)] p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-lg font-bold">{order.tracking_id ?? order.reference}</h3>
                  {order.tracking_id && <small>Web request {order.reference}</small>}
                  <p className="text-sm text-[var(--muted)]">
                    {order.customer_name_snapshot} ·{" "}
                    {new Date(order.created_at).toLocaleString("en-LK", {
                      timeZone: "Asia/Colombo",
                    })}
                  </p>
                </div>
                <strong className="rounded-full bg-amber-50 px-3 py-1 text-xs tracking-wide text-amber-900 uppercase">
                  {order.status.replaceAll("_", " ")}
                </strong>
              </div>
              <ul className="mt-4 grid gap-1 border-t border-[var(--line)] pt-3 text-sm">
                {order.items.map((line) => (
                  <li key={line.id}>
                    {line.quantity} × {line.item_name_snapshot}
                    {line.variant_name_snapshot ? ` · ${line.variant_name_snapshot}` : ""}{" "}
                    <span className="text-[var(--muted)]">
                      — LKR {Number(line.line_total).toFixed(2)}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 font-semibold">
                Estimated items total: LKR {Number(order.estimated_total).toFixed(2)}
              </p>
              <div className="mt-3 grid gap-1 text-sm">
                <p>
                  Request: {order.fulfillment_type?.replaceAll("_", " ") || "Not specified"}
                  {order.requested_for
                    ? ` · ${new Date(order.requested_for).toLocaleString("en-LK", { timeZone: "Asia/Colombo" })}`
                    : ""}
                </p>
                {order.delivery_address && <p>Address: {order.delivery_address}</p>}
                {order.special_instructions && <p>Note: {order.special_instructions}</p>}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  className="reception-button"
                  href={`/admin/restaurant/invoices?order=${order.id}`}
                >
                  Invoice / PDF
                </Link>
                <a
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--line)] px-3"
                  href={`tel:${order.customer_phone_snapshot}`}
                >
                  <Phone size={16} /> {order.customer_phone_snapshot}
                </a>
                {safeMapUrl(order.delivery_maps_url) && (
                  <a
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--line)] px-3"
                    href={order.delivery_maps_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MapPin size={16} /> Open map pin
                  </a>
                )}
              </div>
              {canDelete && (
                <DeleteEntry
                  code="restaurant"
                  table="orders"
                  label={order.reference}
                  id={order.id}
                />
              )}
              {canManage && nextStatuses[order.status]?.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--line)] pt-4">
                  {nextStatuses[order.status].map((status) => (
                    <button
                      type="button"
                      key={status}
                      disabled={Boolean(busy)}
                      className="min-h-11 rounded-lg bg-[var(--ink)] px-3 text-sm font-semibold text-white disabled:opacity-50"
                      onClick={() => change(order.id, status)}
                    >
                      {busy === order.id ? "Saving…" : status.replaceAll("_", " ")}
                    </button>
                  ))}
                </div>
              )}
            </article>
          ))
        ) : (
          <div className="rounded-xl bg-neutral-50 p-8">
            <h3 className="font-bold">No order requests yet</h3>
            <p className="mt-2 text-sm text-[var(--muted)]">
              New requests will appear here after customers submit the Food Hut basket.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
