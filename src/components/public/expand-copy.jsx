"use client";
import { useState, useId } from "react";
export function ExpandCopy({ text, limit }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const words = Array.from(text.matchAll(/\S+/gu));
  const longer = words.length > limit;
  return (
    <p className="product-reading">
      <span id={id}>
        {longer && !open ? text.slice(0, words[limit].index).trimEnd() + "…" : text}
      </span>
      {longer && (
        <>
          {" "}
          <button
            type="button"
            aria-controls={id}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? "See less" : "See more"}
          </button>
        </>
      )}
    </p>
  );
}
