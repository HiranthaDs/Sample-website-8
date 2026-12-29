"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { receptionBookingSchema } from "./reception-validation";

export function ReceptionBookingForm({ rooms, units }) {
  const [selected, setSelected] = useState([]);
  const [dates, setDates] = useState({ start: "", end: "" });
  const range = dates.start && dates.end > dates.start ? dates.start + "/" + dates.end : "";
  const [availability, setAvailability] = useState(null);
  const occupied = availability?.range === range ? availability.occupied : [];
  useEffect(() => {
    if (!range) return;
    const controller = new AbortController();
    async function check() {
      try {
        const [start, end] = range.split("/");
        const response = await fetch(
          "/api/admin/villa/bookings?" + new URLSearchParams({ start, end }),
          { signal: controller.signal, cache: "no-store" },
        );
        if (!response.ok) throw Error();
        const { occupied } = await response.json();
        if (!controller.signal.aborted) {
          setAvailability({ range, occupied });
          setSelected((previous) => previous.filter((id) => !occupied.includes(id)));
        }
      } catch {
        if (!controller.signal.aborted) setAvailability({ range, occupied: [], failed: true });
      }
    }
    check();
    return () => controller.abort();
  }, [range]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState(null);
  const key = useRef(null);
  const messageRef = useRef(null);
  const inFlight = useRef(false);
  useEffect(() => {
    if (message) {
      messageRef.current?.focus({ preventScroll: true });
      messageRef.current?.scrollIntoView?.({ block: "nearest" });
    }
  }, [message]);
  const router = useRouter();
  async function submit(event) {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setMessage("");
    const form = event.currentTarget;
    const values = new FormData(form);
    key.current ??= crypto.randomUUID();
    const payload = {
      action: "create",
      key: key.current,
      ...Object.fromEntries(
        ["name", "phone", "email", "country", "check_in", "check_out", "requests"].map((field) => [
          field,
          values.get(field),
        ]),
      ),
      rooms: selected.map((unit) => ({
        unit,
        adults: Number(values.get(`${unit}-adults`)),
        children: Number(values.get(`${unit}-children`)),
        agreed_total: values.get(`${unit}-amount`),
      })),
    };
    try {
      const parsed = receptionBookingSchema.safeParse(payload);
      if (!parsed.success) throw new Error(parsed.error.issues[0].message);
      const response = await fetch("/api/admin/villa/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setSaved(result.inquiry);
      setMessage("Booking saved. All selected rooms are confirmed.");
      form.reset();
      setDates({ start: "", end: "" });
      setAvailability(null);
      setSelected([]);
      key.current = null;
      router.refresh();
    } catch (error) {
      setMessage(error.message);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  return (
    <details className="reception-create">
      <summary>Add booking</summary>
      <form
        onSubmit={submit}
        onChange={() => {
          if (!busy) key.current = null;
        }}
      >
        <fieldset disabled={busy} className="reception-fields">
          <legend>Guest and stay details</legend>
          <label>
            Customer name
            <input name="name" required minLength={2} maxLength={120} autoComplete="name" />
          </label>
          <label>
            Phone with country code
            <input
              name="phone"
              type="tel"
              required
              pattern="\+[1-9][0-9]{7,14}"
              placeholder="+94…"
              autoComplete="tel"
            />
          </label>
          <label>
            Email (optional)
            <input name="email" type="email" maxLength={254} />
          </label>
          <label>
            Country (optional)
            <input name="country" maxLength={100} />
          </label>
          <label>
            Check-in
            <input
              name="check_in"
              onChange={(e) => setDates({ ...dates, start: e.target.value })}
              type="date"
              required
            />
          </label>
          <label>
            Check-out
            <input
              name="check_out"
              onChange={(e) => setDates({ ...dates, end: e.target.value })}
              type="date"
              required
            />
          </label>
          <label className="reception-wide">
            Guest requests
            <textarea name="requests" maxLength={2000} />
          </label>
        </fieldset>
        <fieldset disabled={busy} className="reception-room-options">
          <legend>Select one or more physical rooms</legend>
          {range && (
            <p role="status">
              {availability?.range !== range
                ? "Checking available rooms…"
                : availability.failed
                  ? "Availability lookup failed. The booking will be checked when saved."
                  : units.filter(
                      (u) =>
                        u.status === "active" &&
                        rooms.some((r) => r.id === u.room_type_id) &&
                        !occupied.includes(u.id),
                    ).length + " physical rooms available for these dates"}
            </p>
          )}
          {units
            .filter(
              (unit) =>
                unit.status === "active" && rooms.some((room) => room.id === unit.room_type_id),
            )
            .map((unit) => {
              const room = rooms.find((item) => item.id === unit.room_type_id);
              return (
                <div key={unit.id} className="reception-room">
                  <label>
                    <input
                      type="checkbox"
                      disabled={occupied.includes(unit.id)}
                      checked={selected.includes(unit.id)}
                      onChange={(event) =>
                        setSelected((previous) =>
                          event.target.checked
                            ? [...previous, unit.id]
                            : previous.filter((id) => id !== unit.id),
                        )
                      }
                    />{" "}
                    {unit.name} ({unit.code}) · {room.name}{" "}
                    {occupied.includes(unit.id) && " · Unavailable"}
                  </label>
                  {selected.includes(unit.id) && (
                    <div className="reception-fields">
                      <label>
                        Adults
                        <input
                          name={`${unit.id}-adults`}
                          type="number"
                          min="1"
                          max={room.max_adults}
                          defaultValue="1"
                          required
                        />
                      </label>
                      <label>
                        Children
                        <input
                          name={`${unit.id}-children`}
                          type="number"
                          min="0"
                          max={room.max_children}
                          defaultValue="0"
                          required
                        />
                      </label>
                      <label>
                        Agreed room total, LKR (optional)
                        <input
                          name={`${unit.id}-amount`}
                          inputMode="decimal"
                          pattern="[0-9]{1,10}([.][0-9]{1,2})?"
                        />
                      </label>
                      <p>
                        Capacity: {room.max_guests} guests. Leave the amount blank to use the
                        calculated estimate.
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          {!units.some((unit) => unit.status === "active") && (
            <p>Add physical rooms in Inventory below before creating a booking.</p>
          )}
        </fieldset>
        <button type="submit" disabled={busy || !selected.length}>
          {busy ? "Saving booking…" : "Save and confirm booking"}
        </button>
        <p ref={messageRef} tabIndex={-1} role="status">
          {message}
        </p>
        {saved && (
          <a className="reception-button" href={`/admin/villa/invoices?inquiry=${saved}`}>
            Generate / print invoice
          </a>
        )}
      </form>
    </details>
  );
}
