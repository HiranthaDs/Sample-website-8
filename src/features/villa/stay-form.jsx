"use client";
import { readSubmissionResponse } from "@/lib/http/submission-response";

import { useState, useSyncExternalStore } from "react";
import Script from "next/script";
import { PhoneField } from "@/components/public/phone-field";
import { StayDatePicker } from "./stay-date-picker";

const subscribeToReady = () => () => {};
const clientReady = () => true;
const serverReady = () => false;

export function StayForm({ rooms, selectedRoom, siteKey }) {
  const ready = useSyncExternalStore(subscribeToReady, clientReady, serverReady);
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [stage, setStage] = useState(1);
  const [stay, setStay] = useState({
    room: selectedRoom || rooms[0]?.id || "",
    checkIn: "",
    checkOut: "",
    adults: 2,
    children: 0,
  });
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const room = rooms.find((item) => item.id === stay.room);
  const nights =
    stay.checkIn && stay.checkOut
      ? Math.round(
          (Date.parse(`${stay.checkOut}T00:00:00Z`) - Date.parse(`${stay.checkIn}T00:00:00Z`)) /
            86400000,
        )
      : 0;
  const dateParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (name) => dateParts.find((entry) => entry.type === name)?.value;
  const today = `${part("year")}-${part("month")}-${part("day")}`;

  function continueToContact(event) {
    const inputs = event.currentTarget.form.querySelectorAll(
      "[data-stay-step='1'] input, [data-stay-step='1'] select",
    );
    for (const input of inputs) if (!input.reportValidity()) return;
    if (nights < 1 || nights > 30) return setError("Choose a stay of 1 to 30 nights.");
    if (stay.checkIn < today) return setError("Check-in cannot be in the past.");
    if (
      room &&
      (stay.adults > room.max_adults ||
        stay.children > room.max_children ||
        stay.adults + stay.children > room.max_guests)
    )
      return setError(
        `This room hosts up to ${room.max_guests} guests, including ${room.max_adults} adults and ${room.max_children} children.`,
      );
    setError("");
    setStage(2);
    requestAnimationFrame(() => document.getElementById("stay-contact-name")?.focus());
  }
  async function submit(event) {
    event.preventDefault();
    setError("");
    setSaving(true);
    const form = new FormData(event.currentTarget);
    const input = Object.fromEntries(form);
    if (!input.phone) {
      setSaving(false);
      setError("Enter a valid phone number with the correct country code.");
      document.getElementById("villa-phone")?.focus();
      return;
    }
    const body = {
      key,
      room_id: input.room_id,
      check_in: input.check_in,
      check_out: input.check_out,
      adults: Number(input.adults),
      children: Number(input.children),
      name: input.name,
      phone: input.phone,
      email: input.email,
      country: input.country,
      arrival_time: input.arrival_time,
      requests: input.requests,
      consent: input.consent === "on",
      turnstile: input["cf-turnstile-response"] || "",
    };
    try {
      const response = await fetch("/api/villa/stay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await readSubmissionResponse(response);
      setResult(data);
      setKey(crypto.randomUUID());
    } catch (cause) {
      setError(cause.message);
    } finally {
      setSaving(false);
    }
  }
  if (result)
    return (
      <section className="stay-confirmation" role="status">
        <p className="stay-kicker">Request saved</p>
        <h2>We have your stay in mind.</h2>
        <p>
          Reference <strong>{result.reference}</strong>. Our team will check availability and get
          back to you. Your stay is not confirmed yet.
        </p>
        {result.whatsappUrl && (
          <a
            className="business-action"
            href={result.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Continue on WhatsApp
          </a>
        )}
        <button
          type="button"
          className="business-action business-action-secondary"
          onClick={() => {
            setResult(null);
            setStage(1);
          }}
        >
          Plan another stay
        </button>
      </section>
    );
  return (
    <div className="stay-experience">
      <div className="stay-form-lead">
        <p className="stay-kicker">A stay made personal</p>
        <h2>Your time away starts here.</h2>
        <p>
          Choose your dates and room, then leave us a way to reach you. We’ll review availability
          and reply personally.
        </p>
      </div>
      <ol className="stay-progress" aria-label="Request steps">
        <li aria-current={stage === 1 ? "step" : undefined}>
          <span>01</span> Your stay
        </li>
        <li aria-current={stage === 2 ? "step" : undefined}>
          <span>02</span> Your details
        </li>
      </ol>
      <form className="stay-form" onSubmit={submit}>
        <div className="stay-form-intro">
          <p className="stay-kicker">Step {stage} / 2</p>
          <h2>{stage === 1 ? "Make room for the moment." : "Let’s stay in touch."}</h2>
          <p>
            {stage === 1
              ? "Tell us when you’d like to arrive and who is coming along."
              : "We only use these details to respond to your stay request."}
          </p>
        </div>
        <div className="stay-fields" data-stay-step="1" hidden={stage !== 1}>
          <label className="stay-wide">
            Room preference
            <select
              disabled={!ready}
              name="room_id"
              value={stay.room}
              onChange={(event) => setStay((current) => ({ ...current, room: event.target.value }))}
              required
            >
              {rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.name} · up to {room.max_guests} guests
                </option>
              ))}
            </select>
          </label>
          <StayDatePicker
            disabled={!ready}
            checkIn={stay.checkIn}
            checkOut={stay.checkOut}
            today={today}
            onChange={(checkIn, checkOut) =>
              setStay((current) => ({ ...current, checkIn, checkOut }))
            }
          />
          <label>
            Check in
            <input
              type="date"
              disabled={!ready}
              name="check_in"
              value={stay.checkIn}
              min={today}
              onChange={(event) =>
                setStay((current) => ({
                  ...current,
                  checkIn: event.target.value,
                  checkOut: current.checkOut > event.target.value ? current.checkOut : "",
                }))
              }
              required
            />
          </label>
          <label>
            Check out
            <input
              type="date"
              disabled={!ready}
              name="check_out"
              value={stay.checkOut}
              min={stay.checkIn || today}
              onChange={(event) =>
                setStay((current) => ({ ...current, checkOut: event.target.value }))
              }
              required
            />
          </label>
          <label>
            Adults
            <input
              type="number"
              disabled={!ready}
              name="adults"
              min="1"
              max="50"
              value={stay.adults}
              onChange={(event) =>
                setStay((current) => ({ ...current, adults: Number(event.target.value) }))
              }
              required
            />
          </label>
          <label>
            Children
            <input
              type="number"
              disabled={!ready}
              name="children"
              min="0"
              max="50"
              value={stay.children}
              onChange={(event) =>
                setStay((current) => ({ ...current, children: Number(event.target.value) }))
              }
              required
            />
          </label>
        </div>
        <div className="stay-stage-actions" hidden={stage !== 1}>
          <p>
            {nights > 0
              ? `${nights} night${nights === 1 ? "" : "s"} · ${stay.adults + stay.children} guests`
              : "No payment is collected with this request."}
          </p>
          <button
            disabled={!ready}
            className="business-action"
            type="button"
            onClick={continueToContact}
          >
            Continue <span aria-hidden="true">→</span>
          </button>
        </div>
        <div className="stay-fields" hidden={stage !== 2}>
          <label className="stay-wide">
            Full name
            <input
              id="stay-contact-name"
              name="name"
              autoComplete="name"
              minLength="2"
              maxLength="120"
              required
            />
          </label>
          <PhoneField id="villa-phone" label="WhatsApp / phone number" />
          <label>
            Email (optional)
            <input name="email" type="email" autoComplete="email" />
          </label>
          <label>
            Country of residence (optional)
            <input name="country" autoComplete="country-name" maxLength="100" />
          </label>
          <label>
            Expected arrival time (optional)
            <input name="arrival_time" type="time" />
          </label>
          <label className="stay-wide">
            Anything we should know? (optional)
            <textarea
              name="requests"
              rows="4"
              maxLength="2000"
              placeholder="Accessibility needs, celebrations, or questions"
            />
          </label>
        </div>
        {stage === 2 && siteKey && (
          <>
            <Script
              src="https://challenges.cloudflare.com/turnstile/v0/api.js"
              strategy="afterInteractive"
            />
            <div className="cf-turnstile" data-sitekey={siteKey} />
          </>
        )}
        <label className="stay-consent" hidden={stage !== 2}>
          <input type="checkbox" name="consent" required /> I agree to save these details so the
          Villa team can reply about this stay. This is a request, not a confirmed booking.
        </label>
        {error && (
          <p className="stay-error" role="alert">
            {error}
          </p>
        )}
        <div className="stay-stage-actions" hidden={stage !== 2}>
          <button
            type="button"
            className="stay-back"
            onClick={() => {
              setStage(1);
              setError("");
            }}
          >
            ← Edit stay
          </button>
          <button className="business-action" type="submit" disabled={saving || !rooms.length}>
            {saving ? "Saving your request…" : "Send request →"}
          </button>
        </div>
      </form>
      <p className="stay-afterword">
        Saved before WhatsApp · No payment now · Personal confirmation
      </p>
    </div>
  );
}
