"use client";

import Link from "next/link";
import { useState } from "react";
import { Search } from "lucide-react";
import { ItemCardContent } from "./item-card-content";
import { formatCurrency } from "@/lib/utils";
function priceLabel(row, item) {
  const base = Math.round(Number(item?.price) * 100);
  if (row.fixed_price != null) return "Offer price " + formatCurrency(row.fixed_price);
  const percentage = row.discount_percentage != null;
  const label = percentage
    ? Number(row.discount_percentage) + "% off"
    : formatCurrency(row.discount_amount) + " off";
  if (!Number.isFinite(base)) return label;
  const savings = percentage
    ? Math.round((base * Number(row.discount_percentage)) / 100)
    : Math.round(Number(row.discount_amount) * 100);
  return label + " · " + formatCurrency(Math.max(0, base - savings) / 100);
}

export function OfferCards({ rows, targets, items, business }) {
  const [query, setQuery] = useState("");
  const byId = new Map(items.map((item) => [item.id, item]));
  const byOffer = new Map(targets.map((target) => [target.offer_id, target]));
  const visible = rows.filter((row) => {
    const target = byOffer.get(row.id);
    const item = byId.get(target?.catalog_item_id ?? target?.room_type_id);
    return (row.title + " " + (item?.name ?? ""))
      .toLocaleLowerCase()
      .includes(query.toLocaleLowerCase().trim());
  });
  return (
    <section aria-label="Offers" className="studio-catalogue menu-card-browser">
      <label className="settings-search-input">
        <Search size={18} aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search offers and items"
          aria-label="Search offers and items"
        />
      </label>
      <div className="studio-item-grid">
        {visible.map((row) => {
          const target = byOffer.get(row.id);
          const item = byId.get(target?.catalog_item_id ?? target?.room_type_id);
          return (
            <Link
              key={row.id}
              className="studio-item-card"
              href={"/admin/" + business + "/offers?edit=" + row.id}
            >
              {item ? (
                <ItemCardContent item={item} />
              ) : (
                <strong>{target?.category_id ? "Category offer" : "Business offer"}</strong>
              )}
              <span className="offer-card-summary">{row.title}</span>
              <strong>{priceLabel(row, item)}</strong>
              {row.short_description && <small>{row.short_description}</small>}
              <small>
                {row.publication_status}
                {row.ends_at &&
                  row.ends_at !== "infinity" &&
                  " · Ends " +
                    new Date(row.ends_at).toLocaleDateString("en-GB", { timeZone: "Asia/Colombo" })}
              </small>
            </Link>
          );
        })}
      </div>
      {!visible.length && <p role="status">No offers found.</p>}
    </section>
  );
}
