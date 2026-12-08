"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Children, useRef, useState } from "react";

export function CampaignCarousel({ children, labels }) {
  const [index, setIndex] = useState(0);
  const touchStart = useRef(null);
  const slides = Children.toArray(children);
  const current = Math.min(index, slides.length - 1);
  function step(change) {
    setIndex((position) => (position + slides.length + change) % slides.length);
  }
  return (
    <section
      className="business-hero beauty-campaign"
      aria-label="Cosmetics campaigns"
      aria-roledescription="carousel"
    >
      <div
        className="campaign-window"
        aria-live="polite"
        onTouchStart={(event) => {
          const point = event.touches[0];
          touchStart.current = event.touches.length === 1 ? [point.clientX, point.clientY] : null;
        }}
        onTouchCancel={() => {
          touchStart.current = null;
        }}
        onTouchEnd={(event) => {
          if (!touchStart.current) return;
          const [x, y] = touchStart.current;
          touchStart.current = null;
          const point = event.changedTouches[0];
          const dx = point.clientX - x;
          if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(point.clientY - y) * 1.5)
            step(dx > 0 ? -1 : 1);
        }}
      >
        {slides[current]}
      </div>
      {slides.length > 1 && (
        <div className="campaign-controls">
          <button type="button" aria-label="Previous campaign" onClick={() => step(-1)}>
            <ChevronLeft aria-hidden="true" />
          </button>
          <div className="campaign-dots" aria-label="Choose a campaign">
            {labels.map((label, i) => (
              <button
                key={i}
                type="button"
                aria-label={label + ", campaign " + (i + 1)}
                aria-pressed={i === current}
                onClick={() => setIndex(i)}
              />
            ))}
          </div>
          <button type="button" aria-label="Next campaign" onClick={() => step(1)}>
            <ChevronRight aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
}
