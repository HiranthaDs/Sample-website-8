"use client";
import { AddCosmeticsItem } from "@/features/cosmetics/basket";
import { useState } from "react";
import { ItemPrice } from "./item-price";
import { AddToCart } from "@/features/restaurant/add-to-cart";
import Link from "next/link";

export function ItemOptions({ item, variants, contact, businessName, food = false }) {
  const [id, setId] = useState("");
  const variant = variants.find((v) => v.id === id);
  const ownPrice = variant?.regular_price != null || variant?.promotional_price != null;
  const regular = variant?.regular_price ?? item.regular_price;
  const sale = ownPrice ? variant.promotional_price : item.promotional_price;
  const baseStatus = item.availability_status;
  const variantStatus =
    variant?.availability_status === "available" &&
    variant.stock_tracking_enabled &&
    variant.stock_quantity === 0
      ? "unavailable"
      : variant?.availability_status;
  const status =
    baseStatus === "unavailable" || baseStatus === "discontinued"
      ? baseStatus
      : variantStatus && variantStatus !== "available"
        ? variantStatus
        : baseStatus;
  const attributes = Object.entries(variant?.attributes ?? {}).filter(([, value]) =>
    ["string", "number"].includes(typeof value),
  );
  const subject = [item.name, variant?.name].filter(Boolean).join(" — ");
  return (
    <div className="option-panel">
      {variants.length > 0 && (
        <label className="option-label">
          Choose an option
          <select value={id} onChange={(e) => setId(e.target.value)}>
            <option value="">Select an option</option>
            {variants.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="item-offer" aria-live="polite" aria-atomic="true">
        <ItemPrice regular={regular} promotional={sale} currency={item.currency} />
        {status && <span className="stock-label">{status}</span>}
        {item.availability_note && <p>{item.availability_note}</p>}
        {attributes.length > 0 && (
          <dl className="option-attributes">
            {attributes.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{String(value)}</dd>
              </div>
            ))}
          </dl>
        )}
        {(variant?.sku || item.sku) && (
          <p className="item-reference">SKU · {variant?.sku || item.sku}</p>
        )}
      </div>
      {!food &&
        businessName === "Cosmetics" &&
        status === "available" &&
        (!variants.length || variant) && (
          <AddCosmeticsItem itemId={item.id} variantId={variant?.id || ""} />
        )}
      {food && status === "available" && (!variants.length || variant) && (
        <div className="item-order-actions">
          <AddToCart itemId={item.id} variantId={variant?.id || ""} />
          <Link href="/restaurant/cart">View basket</Link>
        </div>
      )}
      {food && variants.length > 0 && !variant && (
        <p className="item-reference">Choose an option to add this dish to your basket.</p>
      )}
      {contact?.email && (
        <a
          className="business-action"
          href={"mailto:" + contact.email + "?subject=" + encodeURIComponent(subject)}
        >
          Email {businessName}
        </a>
      )}
      {contact?.phone && (
        <a
          className={"business-action " + (contact.email ? "business-action-secondary" : "")}
          href={"tel:" + contact.phone}
        >
          Call {businessName}
        </a>
      )}
    </div>
  );
}
