"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const dayMs = 86400000;
const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function dateAt(iso) {
  return new Date(`${iso}T00:00:00Z`);
}

function isoDate(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function StayDatePicker({ checkIn, checkOut, today, onChange, disabled = false }) {
  const [view, setView] = useState(() => (checkIn || today).slice(0, 7));
  const [year, month] = view.split("-").map(Number);
  const first = new Date(Date.UTC(year, month - 1, 1));
  const length = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const offset = (first.getUTCDay() + 6) % 7;
  const monthLabel = new Intl.DateTimeFormat("en", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(first);
  const cells = [
    ...Array(offset).fill(null),
    ...Array.from({ length }, (_, index) => isoDate(year, month - 1, index + 1)),
  ];

  function move(delta) {
    const next = new Date(Date.UTC(year, month - 1 + delta, 1));
    setView(isoDate(next.getUTCFullYear(), next.getUTCMonth(), 1).slice(0, 7));
  }

  function pick(day) {
    if (!checkIn || checkOut || day <= checkIn) {
      onChange(day, "");
      return;
    }
    if ((dateAt(day) - dateAt(checkIn)) / dayMs > 30) {
      onChange(day, "");
      return;
    }
    onChange(checkIn, day);
  }

  return (
    <section className="stay-date-picker stay-wide" aria-label="Choose stay dates">
      <div className="stay-calendar-heading">
        <div>
          <strong>Choose your stay</strong>
          <span>
            {checkIn
              ? checkOut
                ? `${checkIn} to ${checkOut}`
                : `Arrival ${checkIn} · now choose departure`
              : "Select arrival, then departure"}
          </span>
        </div>
        <div className="stay-calendar-controls">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => move(-1)}
            disabled={disabled || view <= today.slice(0, 7)}
          >
            <ChevronLeft size={18} />
          </button>
          <strong aria-live="polite">{monthLabel}</strong>
          <button disabled={disabled} type="button" aria-label="Next month" onClick={() => move(1)}>
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
      <p className="stay-calendar-touch-hint">
        Swipe across the dates, or use the date fields below.
      </p>
      <div className="stay-calendar-grid" role="group" aria-label={monthLabel}>
        {weekdays.map((day) => (
          <span className="stay-calendar-weekday" key={day}>
            {day}
          </span>
        ))}
        {cells.map((day, index) =>
          day ? (
            <button
              type="button"
              key={day}
              disabled={disabled || day < today}
              aria-label={new Intl.DateTimeFormat("en", {
                dateStyle: "full",
                timeZone: "UTC",
              }).format(dateAt(day))}
              aria-pressed={day === checkIn || day === checkOut}
              data-in-range={
                checkIn && checkOut && day > checkIn && day < checkOut ? "true" : undefined
              }
              onClick={() => pick(day)}
            >
              {Number(day.slice(-2))}
            </button>
          ) : (
            <span key={`empty-${index}`} />
          ),
        )}
      </div>
      <p>Use the calendar or enter dates below. Stays can be 1 to 30 nights.</p>
    </section>
  );
}
