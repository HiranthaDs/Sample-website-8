"use client";
import { readSubmissionResponse } from "@/lib/http/submission-response";

import Link from "next/link";
import Script from "next/script";
import { useMemo, useState } from "react";
import { ArrowRight, MapPin, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { EditorialImage, isPublicImage } from "@/components/public/editorial-image";
import { PhoneField } from "@/components/public/phone-field";
import {
  clearRestaurantCart,
  changeRestaurantQuantity,
  addRestaurantItem,
  useRestaurantCart,
} from "./cart-store";

function priceMinor(value) {
  return Math.round(Number(value || 0) * 100);
}

function money(minor) {
  return new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency: "LKR",
    maximumFractionDigits: 2,
  }).format(minor / 100);
}

function lineDetails(line, catalogue) {
  const item = catalogue.find((candidate) => candidate.id === line.item_id);
  const variant = item?.variants?.find((candidate) => candidate.id === line.variant_id);
  const available =
    item?.availability_status === "available" &&
    (!item.variants?.length ||
      (variant?.availability_status === "available" &&
        (!variant.stock_tracking_enabled || variant.stock_quantity > 0)));
  const ownPrice = variant?.regular_price != null || variant?.promotional_price != null;
  const price = ownPrice
    ? (variant.promotional_price ?? variant.regular_price)
    : (item?.promotional_price ?? item?.regular_price);
  return { ...line, item, variant, available, price: priceMinor(price) };
}

function MapPoint({ latitude, longitude, mapsUrl, onPosition, onMapsUrl }) {
  const [geoError, setGeoError] = useState("");
  const mapUrl =
    latitude != null && longitude != null
      ? `https://www.google.com/maps?q=${latitude},${longitude}`
      : mapsUrl;
  function useLocation() {
    setGeoError("");
    if (!navigator.geolocation)
      return setGeoError("Location sharing is unavailable in this browser.");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        onPosition({
          latitude: Number(coords.latitude.toFixed(6)),
          longitude: Number(coords.longitude.toFixed(6)),
        }),
      () => setGeoError("Location permission was declined. Paste a Google Maps pin link instead."),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }
  return (
    <div className="order-map-field">
      <div className="order-map-actions">
        <button type="button" onClick={useLocation}>
          <MapPin size={17} aria-hidden="true" /> Use my location
        </button>
        {mapUrl && (
          <a href={mapUrl} target="_blank" rel="noopener noreferrer">
            Check pin in Google Maps ↗
          </a>
        )}
      </div>
      <label htmlFor="order-map-url">Or paste a Google Maps pin link</label>
      <input
        id="order-map-url"
        type="url"
        value={mapsUrl}
        onChange={(event) => onMapsUrl(event.target.value)}
        placeholder="https://maps.app.goo.gl/..."
        maxLength={500}
      />
      {latitude != null && longitude != null && (
        <div className="order-map-preview">
          <iframe
            title="Delivery point preview"
            loading="lazy"
            referrerPolicy="no-referrer"
            src={`https://www.openstreetmap.org/export/embed.html?bbox=${longitude - 0.006}%2C${latitude - 0.004}%2C${longitude + 0.006}%2C${latitude + 0.004}&layer=mapnik&marker=${latitude}%2C${longitude}`}
          />
          <small>
            Map preview © OpenStreetMap contributors. The saved point opens in Google Maps.
          </small>
        </div>
      )}
      {latitude != null && longitude != null && (
        <p className="order-map-note">
          Pin saved: {latitude}, {longitude}. Share the location of the order, not necessarily your
          current location.
        </p>
      )}
      {geoError && <p role="alert">{geoError}</p>}
    </div>
  );
}

export function RestaurantCart({ catalogue, siteKey }) {
  const cart = useRestaurantCart();
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [fulfillment, setFulfillment] = useState("collection");
  const [position, setPosition] = useState({ latitude: null, longitude: null });
  const [mapsUrl, setMapsUrl] = useState("");
  const lines = cart.map((line) => lineDetails(line, catalogue));
  const readyLines = lines.filter((line) => line.available);
  const subtotal = readyLines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const suggestions = useMemo(() => {
    const seed = cart.map((line) => line.item_id).join("");
    const score = (id) =>
      [...(seed + id)].reduce((value, char) => (value * 33 + char.charCodeAt(0)) % 1000003, 7);
    return catalogue
      .filter(
        (item) =>
          item.availability_status === "available" &&
          !item.variants?.length &&
          !cart.some((line) => line.item_id === item.id),
      )
      .sort((a, b) => score(a.id) - score(b.id))
      .slice(0, 3);
  }, [catalogue, cart]);

  async function submit(event) {
    event.preventDefault();
    if (readyLines.length !== lines.length || !readyLines.length)
      return setError("Update unavailable dishes before sending your request.");
    const values = Object.fromEntries(new FormData(event.currentTarget));
    if (!values.phone) {
      setError("Enter a valid phone number with the correct country code.");
      document.getElementById("restaurant-phone")?.focus();
      return;
    }
    const preferredDate = values.requested_for ? new Date(values.requested_for) : null;
    if (preferredDate && Number.isNaN(preferredDate.getTime())) {
      return setError("Please check the preferred date and time.");
    }
    const requestedFor = preferredDate ? preferredDate.toISOString() : "";
    const body = {
      key,
      items: readyLines.map((line) => ({
        item_id: line.item_id,
        variant_id: line.variant_id || "",
        quantity: line.quantity,
        instructions: "",
      })),
      fulfillment,
      requested_for: requestedFor,
      name: values.name,
      phone: values.phone,
      email: values.email,
      address: fulfillment === "delivery" ? values.address : "",
      latitude: fulfillment === "delivery" ? position.latitude : null,
      longitude: fulfillment === "delivery" ? position.longitude : null,
      maps_url:
        fulfillment === "delivery"
          ? mapsUrl ||
            (position.latitude != null
              ? `https://www.google.com/maps?q=${position.latitude},${position.longitude}`
              : "")
          : "",
      instructions: values.instructions,
      consent: values.consent === "on",
      turnstile: values["cf-turnstile-response"] || "",
    };
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/restaurant/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await readSubmissionResponse(response);
      setResult(data);
      clearRestaurantCart();
      setKey(crypto.randomUUID());
    } catch (cause) {
      setError(cause.message);
    } finally {
      setSaving(false);
    }
  }

  if (result)
    return (
      <section className="order-cart-page business-frame order-confirmation" role="status">
        <p className="business-kicker">Request saved</p>
        <h1>It is on its way to our team.</h1>
        <p>
          Reference <strong>{result.reference}</strong>. Food Hut will confirm availability, timing,
          and the final total with you.
        </p>
        {result.estimatedTotal != null && (
          <p>
            Estimated items total: <strong>{money(priceMinor(result.estimatedTotal))}</strong>
          </p>
        )}
        <div className="order-confirm-actions">
          {result.whatsappUrl && (
            <a
              href={result.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="order-submit"
            >
              Continue in WhatsApp <ArrowRight size={18} aria-hidden="true" />
            </a>
          )}
          <Link href="/restaurant/menu">Back to the menu</Link>
        </div>
        {!result.whatsappUrl && (
          <p>The request is saved. A published Food Hut WhatsApp number is not available yet.</p>
        )}
      </section>
    );

  return (
    <div className="order-cart-page business-frame">
      <header className="order-cart-heading">
        <p className="business-kicker">Yellow Girl Food Hut</p>
        <h1>Your basket</h1>
        <p>
          Choose your dishes, then send a request. Our team will confirm the order before preparing
          it.
        </p>
      </header>
      {lines.length ? (
        <div className="order-cart-layout">
          <div>
            <section className="order-cart-lines" aria-label="Basket items">
              {lines.map((line) => (
                <article className="order-cart-line" key={line.item_id + line.variant_id}>
                  <div className="order-line-image">
                    {line.item?.editorial_images?.find(isPublicImage) ? (
                      <EditorialImage image={line.item.editorial_images.find(isPublicImage)} />
                    ) : (
                      <ShoppingBag size={28} aria-hidden="true" />
                    )}
                  </div>
                  <div>
                    <h2>{line.item?.name || "Removed menu item"}</h2>
                    {line.variant && <p>{line.variant.name}</p>}
                    {!line.available && (
                      <p className="order-unavailable">
                        This item is unavailable. Remove it to continue.
                      </p>
                    )}
                    {line.item && (
                      <Link href={`/restaurant/menu/${line.item.slug}`}>View details</Link>
                    )}
                  </div>
                  <div className="order-line-controls">
                    <div className="order-quantity">
                      <button
                        type="button"
                        aria-label={`Remove one ${line.item?.name || "item"}`}
                        onClick={() =>
                          changeRestaurantQuantity(line.item_id, line.variant_id, line.quantity - 1)
                        }
                      >
                        <Minus size={16} />
                      </button>
                      <span>{line.quantity}</span>
                      <button
                        type="button"
                        aria-label={`Add one ${line.item?.name || "item"}`}
                        onClick={() =>
                          changeRestaurantQuantity(line.item_id, line.variant_id, line.quantity + 1)
                        }
                        disabled={line.quantity >= 30}
                      >
                        <Plus size={16} />
                      </button>
                    </div>
                    <strong>{line.available ? money(line.price * line.quantity) : "—"}</strong>
                    <button
                      type="button"
                      className="order-remove"
                      aria-label={`Remove ${line.item?.name || "item"}`}
                      onClick={() => changeRestaurantQuantity(line.item_id, line.variant_id, 0)}
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </article>
              ))}
            </section>
            {suggestions.length > 0 && (
              <section className="order-suggestions">
                <p className="business-kicker">Alongside your picks</p>
                <h2>Something else from the menu</h2>
                <div>
                  {suggestions.map((item) => (
                    <article key={item.id}>
                      <div className="order-suggestion-image">
                        {item.editorial_images?.find(isPublicImage) ? (
                          <EditorialImage image={item.editorial_images.find(isPublicImage)} />
                        ) : (
                          <ShoppingBag size={25} aria-hidden="true" />
                        )}
                      </div>
                      <h3>
                        <Link href={`/restaurant/menu/${item.slug}`}>{item.name}</Link>
                      </h3>
                      <p>{money(priceMinor(item.promotional_price ?? item.regular_price))}</p>
                      <button type="button" onClick={() => addRestaurantItem(item.id)}>
                        Add to basket <Plus size={16} />
                      </button>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </div>
          <form className="order-checkout" onSubmit={submit}>
            <div className="order-total">
              <span>Estimated items total</span>
              <strong>{money(subtotal)}</strong>
            </div>
            <p>Final price and fulfillment are confirmed by Food Hut. No payment is taken here.</p>
            <fieldset>
              <legend>How would you like it?</legend>
              <div className="order-fulfillment">
                {[
                  ["collection", "Collect"],
                  ["delivery", "Ask about delivery"],
                  ["dine_in", "Dine in"],
                  ["other", "Other"],
                ].map(([value, label]) => (
                  <label key={value}>
                    <input
                      type="radio"
                      name="fulfillment"
                      value={value}
                      checked={fulfillment === value}
                      onChange={() => setFulfillment(value)}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            <label>
              Preferred date and time <span>(optional)</span>
              <input type="datetime-local" name="requested_for" />
            </label>
            <div className="order-field-grid">
              <label>
                Your name
                <input name="name" autoComplete="name" required minLength={2} maxLength={120} />
              </label>
              <PhoneField id="restaurant-phone" />
            </div>
            <label>
              Email <span>(optional)</span>
              <input name="email" type="email" autoComplete="email" maxLength={254} />
            </label>
            {fulfillment === "delivery" && (
              <div className="order-delivery">
                <label>
                  Delivery address
                  <textarea
                    name="address"
                    required
                    maxLength={500}
                    rows={3}
                    placeholder="Street address and a nearby landmark"
                  />
                </label>
                <MapPoint
                  latitude={position.latitude}
                  longitude={position.longitude}
                  mapsUrl={mapsUrl}
                  onPosition={setPosition}
                  onMapsUrl={(value) => {
                    setMapsUrl(value);
                    if (value) setPosition({ latitude: null, longitude: null });
                  }}
                />
              </div>
            )}
            <label>
              Instructions <span>(optional)</span>
              <textarea
                name="instructions"
                maxLength={2000}
                rows={3}
                placeholder="Any order notes for the team"
              />
            </label>
            <label className="order-consent">
              <input name="consent" type="checkbox" required />
              <span>
                I agree to save these details so Food Hut can contact me about this request.{" "}
                <Link href="/privacy">Privacy notice</Link>
              </span>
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
            {error && (
              <p className="order-error" role="alert">
                {error}
              </p>
            )}
            <button
              className="order-submit"
              type="submit"
              disabled={saving || !readyLines.length || readyLines.length !== lines.length}
            >
              {saving ? "Saving request…" : "Send order request"}
              <ArrowRight size={18} aria-hidden="true" />
            </button>
            <p className="order-smallprint">
              After your request is saved, you can continue the conversation on WhatsApp.
            </p>
          </form>
        </div>
      ) : (
        <section className="order-cart-empty">
          <ShoppingBag size={34} aria-hidden="true" />
          <h2>Your basket is empty</h2>
          <p>Explore the menu and add the dishes you would like to ask about.</p>
          <Link href="/restaurant/menu">
            Explore the menu <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </section>
      )}
    </div>
  );
}
