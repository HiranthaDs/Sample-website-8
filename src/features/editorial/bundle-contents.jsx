"use client";
import { formatCurrency } from "@/lib/utils";
import { useState } from "react";

export function BundleContents({ items, initial }) {
  const [lines, setLines] = useState(initial ?? []);
  const options = new Map(items.map((item) => [item.id, item]));
  return (
    <fieldset className="grid gap-3 rounded-xl border p-4 sm:col-span-2">
      <legend>Included items or rooms</legend>
      <input type="hidden" name="contents" value={JSON.stringify(lines)} />
      {lines.map((line) => (
        <div key={line.id} className="flex flex-wrap items-center gap-3">
          <div className="grow">
            <strong>{options.get(line.id)?.name ?? "Unavailable record"}</strong>
            {options.get(line.id)?.price != null && (
              <small className="block">
                Catalogue rate {formatCurrency(options.get(line.id).price)}
              </small>
            )}
          </div>
          <label>
            Quantity{" "}
            <input
              type="number"
              required
              min="1"
              max="999"
              className="min-h-11 w-20 rounded-lg border p-2"
              value={line.quantity || ""}
              onChange={(event) =>
                setLines(
                  lines.map((row) =>
                    row.id === line.id ? { ...row, quantity: Number(event.target.value) } : row,
                  ),
                )
              }
            />
          </label>
          <button
            type="button"
            className="min-h-11 underline"
            aria-label={"Remove " + (options.get(line.id)?.name ?? "record")}
            onClick={() => setLines(lines.filter((row) => row.id !== line.id))}
          >
            Remove
          </button>
        </div>
      ))}
      <label className="grid gap-2">
        Add an inclusion
        <select
          className="min-h-11 rounded-lg border px-3"
          value=""
          disabled={lines.length >= 50}
          onChange={(event) => setLines([...lines, { id: event.target.value, quantity: 1 }])}
        >
          <option value="">Choose from this catalogue</option>
          {items
            .filter((item) => !lines.some((line) => line.id === item.id))
            .map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({item.publication_status})
              </option>
            ))}
        </select>
      </label>
    </fieldset>
  );
}
