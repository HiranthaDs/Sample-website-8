"use client";
import { useEffect, useSyncExternalStore } from "react";
import { CatalogCard } from "@/components/public/catalog-card";
import { RecommendationRail } from "@/components/public/recommendation-rail";
const storageKey = "yg-cosmetics-viewed";
function read() {
  try {
    return localStorage.getItem(storageKey) || "[]";
  } catch {
    return "[]";
  }
}
function subscribe(callback) {
  window.addEventListener("storage", callback);
  window.addEventListener(storageKey, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(storageKey, callback);
  };
}
function parse(value) {
  try {
    const ids = JSON.parse(value);
    return Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}
export function RecentlyViewed({ item, products }) {
  const saved = useSyncExternalStore(subscribe, read, () => "[]");
  useEffect(() => {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify([item.id, ...parse(read()).filter((id) => id !== item.id)].slice(0, 12)),
      );
      window.dispatchEvent(new Event(storageKey));
    } catch {}
  }, [item.id]);
  const recent = parse(saved)
    .filter((id) => id !== item.id)
    .map((id) => products.find((p) => p.id === id))
    .filter(Boolean);
  return recent.length ? (
    <RecommendationRail title="Recently viewed">
      {recent.map((p) => (
        <CatalogCard key={p.id} item={p} tone="cosmetics" href={"/cosmetics/products/" + p.slug} />
      ))}
    </RecommendationRail>
  ) : null;
}
