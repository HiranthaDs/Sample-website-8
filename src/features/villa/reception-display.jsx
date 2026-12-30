"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

export function ReceptionDisplay({ month, bookings, blocks, units, rooms }) {
  const panel = useRef(null);
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [filter, setFilter] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const selected = bookings.find((booking) => booking.id === selectedId);
  const [view, setView] = useState("adaptive");
  const [weekStart, setWeekStart] = useState(0);
  const [refreshed, setRefreshed] = useState("");
  useEffect(() => {
    function onFullscreen() {
      setExpanded(Boolean(document.fullscreenElement));
    }
    function onKey(event) {
      if (event.key === "Escape") setExpanded(false);
    }
    document.addEventListener("fullscreenchange", onFullscreen);
    document.addEventListener("keydown", onKey);
    const timer = setInterval(() => {
      router.refresh();
      setRefreshed(new Date().toLocaleTimeString("en-LK", { timeZone: "Asia/Colombo" }));
    }, 60000);
    return () => {
      clearInterval(timer);
      document.removeEventListener("fullscreenchange", onFullscreen);
      document.removeEventListener("keydown", onKey);
    };
  }, [router]);
  async function toggle() {
    if (expanded) {
      if (document.fullscreenElement) await document.exitFullscreen();
      setExpanded(false);
    } else {
      setExpanded(true);
      try {
        await panel.current.requestFullscreen();
      } catch {
        /* Expanded CSS view supports browsers without Fullscreen API. */
      }
    }
  }
  const days = new Date(
    Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0),
  ).getUTCDate();
  const monthDates = Array.from(
    { length: days },
    (_, index) => `${month}-${String(index + 1).padStart(2, "0")}`,
  );
  const start = Math.min(weekStart, Math.floor((days - 1) / 7) * 7);
  const dates = view === "week" ? monthDates.slice(start, start + 7) : monthDates;
  const active = bookings.filter((booking) => ["confirmed", "checked_in"].includes(booking.status));
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Colombo" }).format(new Date());
  return (
    <section
      ref={panel}
      className={`reception-display ${expanded ? "reception-expanded" : ""}`}
      aria-label="Reception room calendar"
    >
      <div className="booking-calendar-head">
        <h2>Reception · {month}</h2>
        <button className="reception-button" onClick={toggle}>
          {expanded ? "Exit full screen" : "Show calendar in full screen"}
        </button>
      </div>
      <div className="reception-toolbar">
        <label>
          View
          <select value={view} onChange={(event) => setView(event.target.value)}>
            <option value="adaptive">Automatic / screen size</option>
            <option value="agenda">List / agenda</option>
            <option value="month">Month schedule</option>
            <option value="week">Week schedule</option>
          </select>
        </label>
        {view === "week" && (
          <div className="reception-toolbar">
            <button
              className="reception-button"
              disabled={start === 0}
              onClick={() => setWeekStart(start - 7)}
            >
              Previous week
            </button>
            <span>
              {dates[0]} to {dates.at(-1)}
            </span>
            <button
              className="reception-button"
              disabled={start + 7 >= days}
              onClick={() => setWeekStart(start + 7)}
            >
              Next week
            </button>
          </div>
        )}
        <label>
          Room type
          <select value={filter} onChange={(event) => setFilter(event.target.value)}>
            <option value="">All rooms</option>
            {rooms.map((room) => (
              <option key={room.id} value={room.id}>
                {room.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Month
          <input
            type="month"
            value={month}
            onChange={(event) => {
              if (event.target.value) router.push(`?month=${event.target.value}`);
            }}
          />
        </label>
        <button
          className="reception-button"
          onClick={() => {
            router.refresh();
            setRefreshed(new Date().toLocaleTimeString("en-LK", { timeZone: "Asia/Colombo" }));
          }}
        >
          Refresh
        </button>
        <p>Refreshes every minute{refreshed ? ` · refreshed ${refreshed}` : ""} · Sri Lanka time</p>
      </div>
      <p>
        {active.filter((booking) => booking.check_in === today).length} arrivals today ·{" "}
        {
          bookings.filter(
            (booking) =>
              ["confirmed", "checked_in", "checked_out"].includes(booking.status) &&
              booking.check_out === today,
          ).length
        }{" "}
        departures today ·{" "}
        {bookings.filter((booking) => ["pending", "contacted"].includes(booking.status)).length}{" "}
        pending requests this month
      </p>
      <p className="reception-legend">
        <span>Available</span>
        <span className="booking-chip confirmed">Confirmed</span>
        <span className="booking-chip checked_in">Checked in</span>
        <span className="booking-chip blocked">Blocked</span> Checkout day is available for the next
        arrival.
      </p>
      <div
        className={`reception-schedule ${view === "adaptive" ? "reception-adaptive-grid" : ""} ${view === "agenda" ? "reception-hidden" : ""}`}
        tabIndex={0}
        role="region"
        aria-label="Scrollable room schedule"
      >
        <table>
          <caption className="sr-only">
            Room availability for {month}; select a reservation for details. Booking list follows
            below.
          </caption>
          <thead>
            <tr>
              <th scope="col">Physical room</th>
              {dates.map((date) => (
                <th key={date} scope="col" className={date === today ? "reception-today" : ""}>
                  {Number(date.slice(-2))}
                  <small>
                    {new Date(`${date}T00:00:00Z`).toLocaleDateString("en", {
                      weekday: "short",
                      timeZone: "UTC",
                    })}
                  </small>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rooms
              .filter((room) => !filter || room.id === filter)
              .map((room) => {
                const inventory = units.filter(
                  (unit) => unit.room_type_id === room.id && unit.status === "active",
                );
                return (
                  <tr key={"summary-" + room.id}>
                    <th scope="row">
                      {room.name}
                      <small>{inventory.length} active rooms</small>
                    </th>
                    {dates.map((date) => {
                      const available = inventory.filter(
                        (unit) =>
                          !active.some(
                            (booking) =>
                              booking.inventory_unit_id === unit.id &&
                              booking.check_in <= date &&
                              booking.check_out > date,
                          ) &&
                          !blocks.some(
                            (block) =>
                              block.is_active &&
                              block.inventory_unit_id === unit.id &&
                              block.blocked_range?.slice(1, 11) <= date &&
                              block.blocked_range?.slice(12, 22) > date,
                          ),
                      ).length;
                      return (
                        <td key={date}>
                          <strong
                            aria-label={
                              date +
                              ", " +
                              room.name +
                              ", " +
                              available +
                              " of " +
                              inventory.length +
                              " available"
                            }
                          >
                            {available}/{inventory.length}
                          </strong>
                          <small> available</small>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            {units
              .filter((unit) => !filter || unit.room_type_id === filter)
              .map((unit) => (
                <tr key={unit.id}>
                  <th scope="row">
                    {unit.name}
                    <small>
                      {unit.code} · {rooms.find((room) => room.id === unit.room_type_id)?.name} ·{" "}
                      {unit.status}
                    </small>
                  </th>
                  {dates.map((date) => {
                    const booking = active.find(
                      (item) =>
                        item.inventory_unit_id === unit.id &&
                        item.check_in <= date &&
                        item.check_out > date,
                    );
                    const block = blocks.find(
                      (item) =>
                        item.is_active &&
                        item.inventory_unit_id === unit.id &&
                        item.blocked_range?.slice(1, 11) <= date &&
                        item.blocked_range?.slice(12, 22) > date,
                    );
                    return (
                      <td key={date} className={date === today ? "reception-today" : ""}>
                        {booking ? (
                          <button
                            className={`reception-slot ${booking.status}`}
                            onClick={() => setSelectedId(booking.id)}
                            aria-label={`${date}, ${unit.name}, ${booking.customer_name_snapshot}, ${booking.status.replaceAll("_", " ")}`}
                          >
                            <strong>{booking.customer_name_snapshot}</strong>
                            <small>
                              {booking.status.replaceAll("_", " ")} ·{" "}
                              {booking.adults + booking.children} guests
                            </small>
                          </button>
                        ) : block ? (
                          <span className="reception-slot blocked" title={block.reason}>
                            Blocked<small>{block.reason}</small>
                          </span>
                        ) : (
                          <span className="reception-free">
                            {unit.status === "active" ? "Available" : "Inactive"}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {(view === "adaptive" || view === "agenda") && (
        <div
          className={
            view === "adaptive" ? "reception-agenda reception-adaptive-agenda" : "reception-agenda"
          }
          role="region"
          aria-label="Reception agenda"
        >
          <h3 className="font-bold">Stays this month</h3>
          {bookings
            .filter((booking) => !filter || booking.room_type_id === filter)
            .map((booking) => (
              <button
                type="button"
                key={booking.id}
                className="reception-agenda-stay"
                onClick={() => setSelectedId(booking.id)}
              >
                <strong>{booking.customer_name_snapshot}</strong>
                <span>
                  {booking.check_in} to {booking.check_out}
                </span>
                <span>
                  {units.find((unit) => unit.id === booking.inventory_unit_id)?.name ||
                    "Unit unassigned"}{" "}
                  / {booking.adults + booking.children} guests
                </span>
                <span className={`booking-chip ${booking.status}`}>
                  {booking.status.replaceAll("_", " ")}
                </span>
              </button>
            ))}
          {!bookings.some((booking) => !filter || booking.room_type_id === filter) && (
            <p>No stays match this view.</p>
          )}
          {blocks
            .filter(
              (block) =>
                !filter ||
                units.some(
                  (unit) => unit.id === block.inventory_unit_id && unit.room_type_id === filter,
                ),
            )
            .map((block) => (
              <div key={block.id} className="reception-agenda-stay">
                <strong>
                  Blocked / {units.find((unit) => unit.id === block.inventory_unit_id)?.name}
                </strong>
                <span>{block.blocked_range}</span>
                <span>{block.reason}</span>
              </div>
            ))}
        </div>
      )}
      {!units.length && <p>No physical rooms yet. Add units in Inventory below.</p>}
      {selected && (
        <div className="reception-detail" role="region" aria-label="Selected stay details">
          <strong>
            {selected.reference} · {selected.customer_name_snapshot}
          </strong>
          <p>
            {selected.check_in} → {selected.check_out} · {selected.adults} adults,{" "}
            {selected.children} children · {selected.status.replaceAll("_", " ")}
          </p>
          <p>Expected arrival: {selected.expected_arrival_time || "Not supplied"}</p>
          <a
            className="reception-button"
            href={`/admin/villa/invoices?inquiry=${selected.inquiry_id}`}
          >
            Invoice
          </a>
          <button className="reception-button" onClick={() => setSelectedId(null)}>
            Close details
          </button>
        </div>
      )}
    </section>
  );
}
