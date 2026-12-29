"use client";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { Children, useEffect, useRef, useState } from "react";

export function CampaignCarousel({ children, labels, business = "cosmetics" }) {
  const [index, setIndex] = useState(0);
  const touchStart = useRef(null);
  const slides = Children.toArray(children);
  const current = Math.min(index, slides.length - 1);
  const count = slides.length;
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    if (count < 2 || paused || reduced) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setIndex((i) => (i + 1) % count);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [count, paused, reduced]);
  function step(change) {
    setPaused(true);
    setIndex((position) => (position + slides.length + change) % slides.length);
  }
  return (
    <section
      className={"hero-slideshow " + (business === "cosmetics" ? "beauty-campaign" : "")}
      aria-label={business + " homepage slideshow"}
      onFocusCapture={() => setPaused(true)}
      aria-roledescription="carousel"
    >
      <div
        className="campaign-window"
        aria-live={paused || reduced ? "polite" : "off"}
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
      {slides.length > 1 && business === "cosmetics" && (
        <p className="beauty-slide-count" aria-label={`Slide ${current + 1} of ${count}`}>
          {String(current + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
        </p>
      )}
      {slides.length > 1 && business !== "cosmetics" && (
        <div className="campaign-controls">
          {!reduced && (
            <button
              type="button"
              aria-label={paused ? "Play slideshow" : "Pause slideshow"}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => setPaused(!paused)}
            >
              {paused ? <Play /> : <Pause />}
            </button>
          )}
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
