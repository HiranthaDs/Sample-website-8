"use client";
import { readSubmissionResponse } from "@/lib/http/submission-response";
import { BankAccounts } from "./bank-accounts";
import Link from "next/link";
import Script from "next/script";
import { minorUnits, money } from "@/features/invoices/document-model";
import { useRef, useState } from "react";
import { PhoneField } from "@/components/public/phone-field";
import { EditorialImage, isPublicImage } from "@/components/public/editorial-image";
import {
  ArrowRight,
  MessageCircle,
  LoaderCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import {
  addCosmeticsItem,
  useCosmeticsCart,
  changeCosmeticsQuantity,
  clearCosmeticsCart,
} from "./cart-store";

export function CosmeticsCartLink() {
  const lines = useCosmeticsCart();
  const count = lines.reduce((total, line) => total + line.quantity, 0);
  return (
    <Link className="cosmetics-contact" href="/cosmetics/cart" aria-label={`Bag, ${count} items`}>
      <span className="cosmetics-cart-label">Bag ({count})</span>
      <span className="cosmetics-cart-icon" aria-hidden="true">
        <ShoppingBag size={22} strokeWidth={1.7} />
        {count > 0 && <small>{count}</small>}
      </span>
    </Link>
  );
}
export function AddCosmeticsItem({ itemId, variantId = "" }) {
  const [added, setAdded] = useState(false);
  return (
    <div className="cosmetics-product-actions">
      <button
        className="business-action"
        onClick={() => setAdded(addCosmeticsItem(itemId, variantId))}
      >
        Add to bag
      </button>
      <Link
        className="business-action business-action-secondary"
        href={`/cosmetics/cart?buy=${encodeURIComponent(itemId)}&variant=${encodeURIComponent(variantId)}`}
      >
        Order now <ArrowRight size={17} aria-hidden="true" />
      </Link>
      {added && (
        <span role="status">
          <Link className="item-return" href="/cosmetics/cart">
            Added - View bag
          </Link>
        </span>
      )}
    </div>
  );
}
export function CosmeticsBasket({ items, siteKey, directItem = null }) {
  const cartLines = useCosmeticsCart();
  const [payment, setPayment] = useState("bank_transfer");
  const [directQuantity, setDirectQuantity] = useState(1);
  const lines = directItem ? [{ ...directItem, quantity: directQuantity }] : cartLines;
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [saved, setSaved] = useState(null);
  const key = useRef(null),
    lastPayload = useRef("");
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const payload = {
      items: lines.map((l) => ({ ...l, variant_id: l.variant_id || "", instructions: "" })),
      fulfillment: "delivery",
      requested_for: "",
      name: values.name,
      phone: values.phone,
      phone2: values.phone2,
      email: values.email,
      address: values.address,
      latitude: null,
      longitude: null,
      maps_url: "",
      instructions: values.instructions,
      payment_method: values.payment_method,
      consent: true,
      turnstile: values["cf-turnstile-response"] || "",
    };
    if (!payload.phone || (values.phone2raw && !payload.phone2)) {
      setError("Enter a valid phone number with country code.");
      setBusy(false);
      return;
    }
    const stable = JSON.stringify({ ...payload, turnstile: "" });
    if (lastPayload.current !== stable) {
      key.current = crypto.randomUUID();
      lastPayload.current = stable;
    }
    try {
      const response = await fetch("/api/cosmetics/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, key: key.current }),
      });
      const result = await readSubmissionResponse(response);
      setSaved({ ...result, payment: values.payment_method });
      if (!directItem) clearCosmeticsCart();
      if (result.whatsappUrl) window.location.assign(result.whatsappUrl);
    } catch (e) {
      setError(e.message || "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  if (saved)
    return (
      <section className="cosmetics-checkout-confirmation business-frame" role="status">
        <span className="checkout-eyebrow">Yellow Girl Cosmetics</span>
        <h1>Order saved</h1>
        <p>Your reference is {saved.reference}.</p>
        {saved.payment === "bank_transfer" && <BankAccounts />}
        {saved.whatsappUrl ? (
          <a className="business-action whatsapp-order-button" href={saved.whatsappUrl}>
            <MessageCircle size={20} aria-hidden="true" />
            Open WhatsApp with order details
          </a>
        ) : (
          <p>The team will contact you to confirm this order.</p>
        )}
      </section>
    );
  return (
    <div className="cosmetics-checkout business-frame">
      <div className="cosmetics-checkout-heading">
        <span className="checkout-eyebrow">Yellow Girl Cosmetics / Checkout</span>
        <h1>{directItem ? "Order this product" : "Your bag"}</h1>
        <p>Review your selection and tell us where to deliver it.</p>
      </div>
      {!lines.length ? (
        <div className="cosmetics-bag-empty">
          <ShoppingBag size={35} strokeWidth={1.4} aria-hidden="true" />
          <h2>Your bag is ready for something lovely.</h2>
          <p>Browse the collection and add products to place an order.</p>
          <Link className="business-action" href="/cosmetics/products">
            Explore products <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <div className="cosmetics-checkout-layout">
          <section className="cosmetics-bag-panel" aria-labelledby="bag-items-heading">
            <div className="cosmetics-checkout-section-heading">
              <h2 id="bag-items-heading">Your selection</h2>
              <span>{lines.reduce((count, line) => count + line.quantity, 0)} items</span>
            </div>
            <ul className="cosmetics-bag-list">
              {lines.map((l) => {
                const item = items.find((i) => i.id === l.item_id);
                const variant = item?.variants?.find((v) => v.id === l.variant_id);
                const image = item?.editorial_images?.find(isPublicImage);
                const price =
                  variant?.promotional_price ??
                  variant?.regular_price ??
                  item?.promotional_price ??
                  item?.regular_price;
                return (
                  <li className="cosmetics-bag-item" key={l.item_id + l.variant_id}>
                    <Link
                      className="cosmetics-bag-image"
                      href={"/cosmetics/products/" + item?.slug}
                    >
                      {image ? (
                        <EditorialImage image={image} />
                      ) : (
                        <ShoppingBag aria-hidden="true" />
                      )}
                    </Link>
                    <div className="cosmetics-bag-item-info">
                      <Link href={"/cosmetics/products/" + item?.slug}>
                        {item?.name || "Unavailable product"}
                      </Link>
                      {variant?.name && <p>{variant.name}</p>}
                      {price != null && <span>LKR {money(minorUnits(price))} each</span>}
                      <div
                        className="cosmetics-quantity"
                        aria-label={`Quantity for ${item?.name || "product"}`}
                      >
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          disabled={l.quantity <= 1}
                          onClick={() =>
                            directItem
                              ? setDirectQuantity((value) => Math.max(1, value - 1))
                              : changeCosmeticsQuantity(l.item_id, l.variant_id, l.quantity - 1)
                          }
                        >
                          <Minus size={16} aria-hidden="true" />
                        </button>
                        <span>{l.quantity}</span>
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          disabled={l.quantity >= 30}
                          onClick={() =>
                            directItem
                              ? setDirectQuantity((value) => Math.min(30, value + 1))
                              : changeCosmeticsQuantity(l.item_id, l.variant_id, l.quantity + 1)
                          }
                        >
                          <Plus size={16} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    <div className="cosmetics-bag-item-end">
                      {price != null && (
                        <strong>LKR {money(minorUnits(price) * l.quantity)}</strong>
                      )}
                      {!directItem && (
                        <button
                          className="cosmetics-remove-item"
                          type="button"
                          aria-label={`Remove ${item?.name || "product"}`}
                          onClick={() => changeCosmeticsQuantity(l.item_id, l.variant_id, 0)}
                        >
                          <Trash2 size={17} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="cosmetics-bag-total">
              <span>Product subtotal</span>
              <strong>
                LKR{" "}
                {money(
                  lines.reduce((total, line) => {
                    const item = items.find((entry) => entry.id === line.item_id);
                    const variant = item?.variants?.find((entry) => entry.id === line.variant_id);
                    const price =
                      variant?.promotional_price ??
                      variant?.regular_price ??
                      item?.promotional_price ??
                      item?.regular_price;
                    return total + (price == null ? 0 : minorUnits(price) * line.quantity);
                  }, 0),
                )}
              </strong>
            </div>
            <p className="cosmetics-bag-note">
              Delivery charges and the final amount will be confirmed by our team.
            </p>
            <Link className="cosmetics-continue" href="/cosmetics/products">
              Continue shopping <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </section>
          <form className="cosmetics-checkout-form" onSubmit={submit}>
            <h2>Delivery details</h2>
            <p>We’ll use these details to confirm your order.</p>
            <fieldset disabled={busy}>
              <label>
                Full name
                <input name="name" required minLength={2} maxLength={120} autoComplete="name" />
              </label>
              <label>
                Email
                <input type="email" name="email" maxLength={254} autoComplete="email" />
              </label>
              <PhoneField />
              <PhoneField
                id="second-phone"
                name="phone2"
                label="Second phone (optional)"
                required={false}
              />
              <label>
                Delivery address
                <textarea name="address" required maxLength={500} autoComplete="street-address" />
              </label>
              <label>
                Note
                <textarea name="instructions" maxLength={2000} />
              </label>
              <label>
                Payment option
                <select
                  name="payment_method"
                  value={payment}
                  onChange={(e) => setPayment(e.target.value)}
                >
                  <option value="bank_transfer">Bank transfer</option>
                  <option value="cod">Cash on Delivery</option>
                </select>
              </label>
              {payment === "bank_transfer" && <BankAccounts />}
              <label className="cosmetics-consent">
                <input type="checkbox" required /> I agree to be contacted about this order.
              </label>
              {siteKey && (
                <>
                  <Script
                    src="https://challenges.cloudflare.com/turnstile/v0/api.js"
                    strategy="afterInteractive"
                  />
                  <div className="cf-turnstile" data-sitekey={siteKey} />
                </>
              )}
              <button
                className="business-action whatsapp-order-button"
                type="submit"
                disabled={busy}
                aria-busy={busy}
              >
                {busy ? (
                  <LoaderCircle className="whatsapp-saving-icon" size={20} aria-hidden="true" />
                ) : (
                  <MessageCircle size={20} aria-hidden="true" />
                )}
                {busy ? "Saving order..." : "Save order & open WhatsApp"}
              </button>
              {error && <p role="alert">{error}</p>}
            </fieldset>
          </form>
        </div>
      )}
    </div>
  );
}
