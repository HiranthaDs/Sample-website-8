"use client";
import { useEffect } from "react";
export function PrintButton() {
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("print") !== "1") return;
    const frame = requestAnimationFrame(() => {
      url.searchParams.delete("print");
      window.history.replaceState(window.history.state, "", url);
      window.print();
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <button className="settings-section-button print:hidden" onClick={() => window.print()}>
      Print POS receipt
    </button>
  );
}
