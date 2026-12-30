"use client";
import { useRef } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
export function SwipeShelf({ label, children, count }) {
  const ref = useRef(null);
  function move(dir) {
    const el = ref.current;
    const cards = Array.from(el.children);
    if (cards.length < 2) return;
    const step = cards[1].offsetLeft - cards[0].offsetLeft;
    const end = el.scrollWidth - el.clientWidth;
    el.scrollTo({
      left:
        dir > 0 && el.scrollLeft >= end - 2
          ? 0
          : dir < 0 && el.scrollLeft < 2
            ? end
            : el.scrollLeft + step * dir,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }
  return (
    <div className="portal-shelf">
      {count > 1 && (
        <div className="shelf-buttons">
          <button type="button" aria-label={"Previous " + label} onClick={() => move(-1)}>
            <ArrowLeft size={18} />
          </button>
          <button type="button" aria-label={"Next " + label} onClick={() => move(1)}>
            <ArrowRight size={18} />
          </button>
        </div>
      )}
      <div ref={ref} className="shelf-track" tabIndex={0} role="region" aria-label={label}>
        {children}
      </div>
    </div>
  );
}
