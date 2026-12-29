"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
export function CosmeticsOrderNotification() {
  const pathname = usePathname();
  const active = pathname.startsWith("/admin/cosmetics");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    let seen = null;
    async function check() {
      try {
        const res = await fetch("/api/admin/cosmetics/orders");
        if (!res.ok) return;
        const { orders } = await res.json();
        if (cancelled) return;
        const current = new Set(orders.map((o) => o.id));
        if (seen && orders.some((o) => !seen.has(o.id))) setNotice("New Cosmetics order received");
        seen = current;
      } catch {}
    }
    check();
    const timer = setInterval(() => {
      if (!document.hidden) check();
    }, 20000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [active]);
  return active && notice ? (
    <aside
      role="status"
      className="fixed right-4 bottom-20 z-50 rounded-xl border bg-white p-4 shadow-lg"
    >
      <Link href="/admin/cosmetics/orders">{notice} - View orders</Link>
      <button className="ml-3 min-h-11" onClick={() => setNotice("")}>
        Dismiss
      </button>
    </aside>
  ) : null;
}
