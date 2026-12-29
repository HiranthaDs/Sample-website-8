"use client";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useId, useRef, useEffect, useState } from "react";

function scrollOne(el, dir) {
  const width = el.children[1]?.offsetLeft - el.children[0]?.offsetLeft || el.clientWidth;
  el.scrollBy({
    left: dir * width,
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
  });
}

export function RecommendationRail({ title, children, autoplay = false }) {
  const rail = useRef(null);
  const id = useId();
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(true);
  const [edges, setEdges] = useState({ first: true, last: true });
  useEffect(() => {
    const el = rail.current;
    function measure() {
      setEdges({
        first: el.scrollLeft < 2,
        last: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2,
      });
    }
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", measure);
    };
  }, [children]);
  useEffect(() => {
    if (!autoplay) return;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(media.matches);
    sync();
    media.addEventListener("change", sync);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      threshold: 0.5,
    });
    observer.observe(rail.current);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", sync);
    };
  }, [autoplay]);
  const overflow = !(edges.first && edges.last);
  useEffect(() => {
    if (!autoplay || !overflow || !visible || paused || reduced) return;
    const timer = setInterval(() => {
      if (document.hidden) return;
      const el = rail.current;
      if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 2)
        el.scrollTo({ left: 0, behavior: "smooth" });
      else scrollOne(el, 1);
    }, 6500);
    return () => clearInterval(timer);
  }, [autoplay, overflow, visible, paused, reduced]);
  function slide(dir) {
    setPaused(true);
    scrollOne(rail.current, dir);
  }
  return (
    <section
      className="recommendations"
      aria-labelledby={id}
      onFocusCapture={() => setPaused(true)}
    >
      <header>
        <h2 id={id}>{title}</h2>
        {(!edges.first || !edges.last) && (
          <div>
            {autoplay && !reduced && (
              <button
                type="button"
                aria-label={paused ? "Play recommendations" : "Pause recommendations"}
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => setPaused(!paused)}
              >
                {paused ? <Play /> : <Pause />}
              </button>
            )}
            <button
              type="button"
              aria-label="Previous recommendations"
              disabled={edges.first}
              onClick={() => slide(-1)}
            >
              <ChevronLeft />
            </button>
            <button
              type="button"
              aria-label="Next recommendations"
              disabled={edges.last}
              onClick={() => slide(1)}
            >
              <ChevronRight />
            </button>
          </div>
        )}
      </header>
      <div
        className="recommendation-track"
        ref={rail}
        onPointerDown={() => setPaused(true)}
        onWheel={() => setPaused(true)}
      >
        {children}
      </div>
    </section>
  );
}
