"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ReceptionBookingForm } from "./reception-booking-form";
import { ReceptionDisplay } from "./reception-display";

function BookingAmount({ booking }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const total = new FormData(event.currentTarget).get("total");
      const response = await fetch("/api/admin/villa/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "amount", booking: booking.id, total }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setMessage("Agreed amount saved.");
      router.refresh();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="booking-actions" onSubmit={save}>
      <label>
        Agreed room total (LKR)
        <input
          name="total"
          defaultValue={booking.final_agreed_total ?? ""}
          required
          inputMode="decimal"
          pattern="[0-9]{1,10}([.][0-9]{1,2})?"
        />
      </label>
      <button disabled={busy}>{busy ? "Saving..." : "Save agreed amount"}</button>
      <span role="status">{message}</span>
    </form>
  );
}

function BookingAction({ booking, units }) {
  const [status, setStatus] = useState(
    booking.status === "pending"
      ? "contacted"
      : booking.status === "contacted"
        ? "confirmed"
        : booking.status === "confirmed"
          ? "checked_in"
          : "checked_out",
  );
  const [unit, setUnit] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const allowed = {
    pending: ["contacted", "confirmed", "rejected", "cancelled"],
    contacted: ["confirmed", "rejected", "cancelled"],
    confirmed: ["checked_in", "cancelled", "no_show"],
    checked_in: ["checked_out"],
  }[booking.status];
  if (!allowed) return null;
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/villa/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "status",
          booking: booking.id,
          status,
          unit: status === "confirmed" ? unit || null : null,
        }),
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
    <form className="booking-actions" onSubmit={submit}>
      <label>
        Next step
        <select value={status} onChange={(event) => setStatus(event.target.value)}>
          {allowed.map((value) => (
            <option value={value} key={value}>
              {value.replaceAll("_", " ")}
            </option>
          ))}
        </select>
      </label>
      {status === "confirmed" && (
        <label>
          Assign unit
          <select required value={unit} onChange={(event) => setUnit(event.target.value)}>
            <option value="">Choose a unit</option>
            {units
              .filter(
                (item) => item.room_type_id === booking.room_type_id && item.status === "active",
              )
              .map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.code})
                </option>
              ))}
          </select>
        </label>
      )}
      <button disabled={busy} type="submit">
        {busy ? "Saving…" : "Save status"}
      </button>
      {message && <span role="alert">{message}</span>}
    </form>
  );
}

function InventoryAction({ rooms, units, blocks }) {
  const [message, setMessage] = useState("");
  const router = useRouter();
  async function submit(event, action) {
    event.preventDefault();
    const form = event.currentTarget;
    setMessage("");
    const values = Object.fromEntries(new FormData(form));
    try {
      const response = await fetch("/api/admin/villa/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...values }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      form.reset();
      router.refresh();
    } catch (error) {
      setMessage(error.message);
    }
  }
  return (
    <div className="booking-inventory">
      <details>
        <summary>Add a physical room / unit</summary>
        <form onSubmit={(event) => submit(event, "unit")}>
          <label>
            Room type
            <select name="room" required>
              {rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Unit code
            <input name="code" required maxLength="40" placeholder="Room 1" />
          </label>
          <label>
            Unit name
            <input name="name" required maxLength="100" placeholder="Garden room 1" />
          </label>
          <button type="submit">Add unit</button>
        </form>
      </details>
      <div className="booking-list" aria-label="External booking and maintenance blocks">
        {blocks.map((block) => (
          <div className="booking-record" key={block.id}>
            <span>
              {units.find((unit) => unit.id === block.inventory_unit_id)?.name || "Unit"} ·{" "}
              {block.blocked_range} · {block.reason}
            </span>
            <button
              type="button"
              onClick={async () => {
                if (
                  !window.confirm(
                    "Remove this date block? The dates will be available for confirmation again.",
                  )
                )
                  return;
                setMessage("");
                const response = await fetch("/api/admin/villa/bookings", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action: "unblock", block: block.id }),
                });
                const result = await response.json();
                if (!response.ok) setMessage(result.error);
                else router.refresh();
              }}
            >
              Remove block
            </button>
          </div>
        ))}
      </div>
      <details>
        <summary>Block dates from another platform or maintenance</summary>
        <form onSubmit={(event) => submit(event, "block")}>
          <label>
            Unit
            <select name="unit" required>
              {units.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unit.name} ({unit.code})
                </option>
              ))}
            </select>
          </label>
          <label>
            From
            <input name="start" type="date" required />
          </label>
          <label>
            Until (checkout day)
            <input name="end" type="date" required />
          </label>
          <label>
            Reason
            <input
              name="reason"
              required
              maxLength="500"
              placeholder="Other platform booking reference"
            />
          </label>
          <button type="submit">Block dates</button>
        </form>
      </details>
      {message && <p role="alert">{message}</p>}
    </div>
  );
}

export function BookingCalendar({ month, bookings, blocks, units, rooms, canManage }) {
  const days = new Date(
    Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0),
  ).getUTCDate();
  const dates = Array.from(
    { length: days },
    (_, index) => `${month}-${String(index + 1).padStart(2, "0")}`,
  );
  const previous = new Date(`${month}-01T00:00:00Z`);
  previous.setUTCMonth(previous.getUTCMonth() - 1);
  const next = new Date(`${month}-01T00:00:00Z`);
  next.setUTCMonth(next.getUTCMonth() + 1);
  return (
    <div className="booking-calendar">
      {canManage && <ReceptionBookingForm rooms={rooms} units={units} />}
      <ReceptionDisplay
        month={month}
        bookings={bookings}
        blocks={blocks}
        units={units}
        rooms={rooms}
      />
      <div className="booking-calendar-head">
        <h2>Stay calendar · {month}</h2>
        <nav aria-label="Calendar months">
          <a href={`?month=${previous.toISOString().slice(0, 7)}`}>Previous</a>
          <a href={`?month=${next.toISOString().slice(0, 7)}`}>Next</a>
        </nav>
      </div>
      <p>
        Pending requests are shown for planning. Only confirmed stays and date blocks reserve a
        unit.
      </p>
      <div className="booking-days" role="list" aria-label="Booking calendar">
        {Array.from({ length: new Date(`${month}-01T00:00:00Z`).getUTCDay() }, (_, index) => (
          <div key={`blank-${index}`} className="booking-day-blank" aria-hidden="true" />
        ))}
        {dates.map((date) => {
          const onDay = bookings.filter(
            (item) =>
              !["cancelled", "rejected", "no_show"].includes(item.status) &&
              item.check_in <= date &&
              item.check_out > date,
          );
          const blocked = blocks.filter(
            (item) =>
              item.is_active &&
              item.blocked_range?.slice(1, 11) <= date &&
              item.blocked_range?.slice(12, 22) > date,
          );
          return (
            <div key={date} role="listitem" className="booking-day">
              <strong>{Number(date.slice(-2))}</strong>
              {onDay.map((item) => (
                <span key={item.id} className={`booking-chip ${item.status}`}>
                  {item.reference} · {item.status.replaceAll("_", " ")}
                </span>
              ))}
              {blocked.map((item) => (
                <span key={item.id} className="booking-chip blocked">
                  Blocked · {item.reason}
                </span>
              ))}
            </div>
          );
        })}
      </div>
      <h2>Stay requests and bookings</h2>
      <div className="booking-list">
        {bookings.length ? (
          bookings.map((item) => (
            <article key={item.id} className="booking-record">
              <div>
                <strong>{item.reference}</strong>{" "}
                <span className={`booking-chip ${item.status}`}>
                  {item.status.replaceAll("_", " ")}
                </span>
                <p>
                  {item.customer_name_snapshot} · {item.customer_phone_snapshot}
                </p>
                {item.customer_email_snapshot && <p>Email: {item.customer_email_snapshot}</p>}
                {item.country_of_residence && <p>Country: {item.country_of_residence}</p>}
                {item.expected_arrival_time && (
                  <p>Expected arrival: {item.expected_arrival_time}</p>
                )}
                <p>
                  {item.check_in} to {item.check_out} · {item.adults} adults, {item.children}{" "}
                  children
                </p>
                <p>
                  {rooms.find((room) => room.id === item.room_type_id)?.name || "Room"}
                  {item.inventory_unit_id
                    ? ` · ${units.find((unit) => unit.id === item.inventory_unit_id)?.name || "Assigned unit"}`
                    : " · unit unassigned"}
                </p>
                {item.special_requests && <p>Request: {item.special_requests}</p>}
                <p>
                  Initial estimate: {item.currency} {item.estimated_total} · confirm the final
                  amount with the guest
                </p>
              </div>
              <div>
                <a
                  className="reception-button"
                  href={`/admin/villa/invoices?inquiry=${item.inquiry_id}`}
                >
                  Invoice / print
                </a>
                {canManage && (
                  <>
                    <BookingAction booking={item} units={units} />
                    <BookingAmount booking={item} />
                  </>
                )}
              </div>
            </article>
          ))
        ) : (
          <p>No stays found for this month.</p>
        )}
      </div>
      <h2>Inventory and external bookings</h2>
      {canManage && <InventoryAction rooms={rooms} units={units} blocks={blocks} />}
    </div>
  );
}
