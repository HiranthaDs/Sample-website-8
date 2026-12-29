"use client";
import { useState } from "react";
import { updateRegularPrice } from "./update-price";
export function QuickPrice({ business, item }) {
  const [revision, setRevision] = useState(item.revision);
  const [price, setPrice] = useState(String(item.price ?? ""));
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try {
      const result = await updateRegularPrice(business, item.id, revision, price);
      if (result.error) setFeedback(result.error);
      else {
        setRevision(result.revision);
        setFeedback("Regular price saved.");
      }
    } catch {
      setFeedback("Could not confirm the price change. Refresh to check the item.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <details>
      <summary className="settings-section-button">Change regular price</summary>
      <label>
        Regular price (LKR)
        <input
          className="min-h-11 rounded-lg border p-2"
          type="number"
          step=".01"
          min="0"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
      </label>
      <button className="settings-section-button" type="button" disabled={busy} onClick={save}>
        Save regular price
      </button>
      <p role="status">{feedback}</p>
    </details>
  );
}
