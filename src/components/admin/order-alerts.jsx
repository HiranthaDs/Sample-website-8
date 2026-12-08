"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BellRing } from "lucide-react";

export function OrderAlerts() {
  const [alert, setAlert] = useState(null);
  const last = useRef(null);
  useEffect(() => {
    let active = true;
    async function check() {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch("/api/admin/restaurant/orders", { cache: "no-store" });
        if (!response.ok) return;
        const data = await response.json();
        if (!active) return;
        const reference = data.latest?.reference;
        if (last.current && reference && last.current !== reference)
          setAlert(`A new Food Hut request arrived: ${reference}`);
        last.current = reference;
        if (data.newCount > 0)
          setAlert(
            (current) =>
              current ||
              `${data.newCount} Food Hut ${data.newCount === 1 ? "request needs" : "requests need"} attention`,
          );
        if (data.newCount === 0) setAlert(null);
      } catch {
        // Keep the current page usable if a background refresh fails.
      }
    }
    check();
    const timer = window.setInterval(check, 30000);
    document.addEventListener("visibilitychange", check);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  if (!alert) return null;
  return (
    <div
      className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-amber-950"
      role="status"
      aria-live="polite"
    >
      <span className="flex items-center gap-2 font-semibold">
        <BellRing size={19} aria-hidden="true" /> {alert}
      </span>
      <Link
        href="/admin/restaurant/orders"
        className="min-h-11 rounded-lg bg-amber-950 px-4 py-3 text-sm font-bold text-white"
      >
        Review orders
      </Link>
    </div>
  );
}
