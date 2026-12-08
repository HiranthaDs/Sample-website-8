"use client";

import { useSyncExternalStore } from "react";

const storageKey = "yellow-girl-restaurant-cart-v1";
const empty = [];
let snapshot = empty;
let loaded = false;
const listeners = new Set();

function safeLines(value) {
  if (!Array.isArray(value)) return empty;
  return value
    .filter(
      (line) =>
        line &&
        typeof line.item_id === "string" &&
        (typeof line.variant_id === "string" || line.variant_id === undefined) &&
        Number.isInteger(line.quantity) &&
        line.quantity > 0 &&
        line.quantity <= 30,
    )
    .slice(0, 20);
}

function notify() {
  for (const listener of listeners) listener();
}

function read() {
  if (!loaded && typeof window !== "undefined") {
    loaded = true;
    try {
      snapshot = safeLines(JSON.parse(localStorage.getItem(storageKey) || "[]"));
    } catch {
      snapshot = empty;
    }
  }
  return snapshot;
}

function subscribe(listener) {
  listeners.add(listener);
  const onStorage = (event) => {
    if (event.key === storageKey) {
      loaded = false;
      read();
      notify();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function write(lines) {
  snapshot = safeLines(lines);
  loaded = true;
  try {
    localStorage.setItem(storageKey, JSON.stringify(snapshot));
  } catch {
    // The cart still works for this tab when browser storage is unavailable.
  }
  notify();
}

export function useRestaurantCart() {
  return useSyncExternalStore(subscribe, read, () => empty);
}

export function addRestaurantItem(item_id, variant_id = "", quantity = 1) {
  const lines = read();
  const index = lines.findIndex(
    (line) => line.item_id === item_id && line.variant_id === variant_id,
  );
  if (index >= 0) {
    write(
      lines.map((line, position) =>
        position === index ? { ...line, quantity: Math.min(30, line.quantity + quantity) } : line,
      ),
    );
    return true;
  }
  if (lines.length >= 20) return false;
  write([...lines, { item_id, variant_id, quantity }]);
  return true;
}

export function changeRestaurantQuantity(item_id, variant_id, quantity) {
  const lines = read();
  write(
    quantity < 1
      ? lines.filter((line) => line.item_id !== item_id || line.variant_id !== variant_id)
      : lines.map((line) =>
          line.item_id === item_id && line.variant_id === variant_id
            ? { ...line, quantity: Math.min(30, quantity) }
            : line,
        ),
  );
}

export function clearRestaurantCart() {
  write(empty);
}
