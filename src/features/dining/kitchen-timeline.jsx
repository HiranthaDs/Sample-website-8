"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { updateKitchenLine } from "./actions";
function orderId(n) {
  return "FH-" + String(n).padStart(6, "0");
}
export function KitchenTimeline({ tickets, loadedAt }) {
  const router = useRouter();
  const [now, setNow] = useState(null);
  const [online, setOnline] = useState(true);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState("");
  useEffect(() => {
    const tick = () => {
      setNow(Date.now());
      setOnline(navigator.onLine);
    };
    const frame = requestAnimationFrame(tick),
      clock = setInterval(tick, 1000);
    const refresh = () => {
      if (!document.hidden && navigator.onLine) router.refresh();
    };
    const polling = setInterval(refresh, 10000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      cancelAnimationFrame(frame);
      clearInterval(clock);
      clearInterval(polling);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);
  const groups = new Map();
  for (const ticket of tickets)
    for (const line of ticket.items ?? []) {
      if (!["submitted", "preparing"].includes(line.status)) continue;
      const key = line.catalog_item_id + "|" + line.name + "|" + (line.note ?? "");
      if (!groups.has(key))
        groups.set(key, { name: line.name, note: line.note, quantity: 0, tables: [] });
      const group = groups.get(key);
      group.quantity += line.quantity;
      group.tables.push({
        table: ticket.table_number,
        quantity: line.quantity,
        order: orderId(ticket.order_number),
      });
    }
  async function change(id, status) {
    setBusy(id);
    try {
      const result = await updateKitchenLine(id, status);
      setMessage(result.error ?? "Item updated.");
      router.refresh();
    } catch {
      setMessage("Connection interrupted. Refresh to check this item.");
    } finally {
      setBusy("");
    }
  }
  const stale = now && now - Date.parse(loadedAt) > 45000;
  return (
    <main className="kitchen-screen">
      <header>
        <h1>Kitchen</h1>
        <span role="status">
          {!online ? "Offline" : stale ? "Updates delayed" : "Connected"} · Last sync{" "}
          {new Date(loadedAt).toLocaleTimeString("en-GB", { timeZone: "Asia/Colombo" })}
        </span>
        <button onClick={() => router.refresh()}>Refresh</button>
      </header>
      <section className="dish-summary" aria-label="Dishes to prepare">
        {Array.from(groups, ([key, g]) => (
          <details key={key}>
            <summary>
              {g.name} × {g.quantity}
              {g.note && <small> · {g.note}</small>}
            </summary>
            {g.tables.map((t, n) => (
              <p key={n}>
                Table {t.table} × {t.quantity} · {t.order}
              </p>
            ))}
          </details>
        ))}
      </section>
      <div className="timeline-scale">
        <span>Ticket and dishes</span>
        <div>
          30 min ago <span>25 · 20 · 15 · 10 · 5</span> Now
        </div>
      </div>
      {!tickets.length && <p>No kitchen tickets.</p>}
      {tickets.map((t) => {
        const allReady = (t.items ?? []).every((i) => i.ready_at);
        const finishTime = allReady ? Math.max(...t.items.map((i) => Date.parse(i.ready_at))) : now;
        const seconds = now
          ? Math.max(0, Math.floor((finishTime - Date.parse(t.submitted_at)) / 1000))
          : 0;
        const unfinished = (t.items ?? []).some((i) =>
          ["submitted", "preparing"].includes(i.status),
        );
        const late = unfinished && seconds >= 720;
        return (
          <article key={t.id} className={"gantt-ticket" + (late ? " overdue" : "")}>
            <div>
              <h2>
                Table {t.table_number}{" "}
                <small>
                  {orderId(t.order_number)} / R{t.round_number}
                </small>
              </h2>
              {t.previous_table && (
                <p>
                  Moved from {t.previous_table} to {t.table_number}
                </p>
              )}
              <p>
                {t.waiter_name} · {late ? "Overdue · " : ""}
                {Math.floor(seconds / 60)}m {seconds % 60}s
              </p>
              {(t.items ?? []).map((i) => (
                <div key={i.id} className="kitchen-line">
                  <span>
                    {i.quantity} × {i.name}
                    {i.note && <strong> · {i.note}</strong>}
                    <small> · {i.status}</small>
                  </span>
                  {i.status === "submitted" && (
                    <button disabled={!!busy} onClick={() => change(i.id, "preparing")}>
                      Start cooking
                    </button>
                  )}
                  {["submitted", "preparing"].includes(i.status) && (
                    <button disabled={!!busy} onClick={() => change(i.id, "ready")}>
                      Mark cooked
                    </button>
                  )}
                </div>
              ))}
            </div>
            <div
              className="gantt-track"
              aria-label={"Elapsed " + Math.floor(seconds / 60) + " minutes"}
            >
              {(t.items ?? []).map((i) => {
                const finish = i.ready_at ? Date.parse(i.ready_at) : now;
                const elapsed = now
                  ? Math.max(0, (finish - Date.parse(t.submitted_at)) / 60000)
                  : 0;
                return (
                  <div
                    key={i.id}
                    className={"gantt-bar " + i.status}
                    style={{
                      width: Math.min(100, (elapsed / 30) * 100) + "%",
                      background: i.started_at
                        ? "linear-gradient(90deg,#a8c7fa " +
                          Math.max(
                            0,
                            Math.min(
                              100,
                              ((Date.parse(i.started_at) - Date.parse(t.submitted_at)) /
                                (finish - Date.parse(t.submitted_at))) *
                                100,
                            ),
                          ) +
                          "%, " +
                          (i.ready_at ? "#b8e4cb" : "#ffe0a3") +
                          " 0)"
                        : undefined,
                    }}
                  >
                    <span>
                      {i.name} · {i.status}
                    </span>
                  </div>
                );
              })}
            </div>
          </article>
        );
      })}
      <p role="status">{message}</p>
    </main>
  );
}
