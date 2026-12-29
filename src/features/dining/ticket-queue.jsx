"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { updateKitchenLine, changeTicket } from "./actions";
export function TicketQueue({ tickets, kitchen = false }) {
  const router = useRouter();
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState("");
  const [now, setNow] = useState(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, 1000);
    const frame = requestAnimationFrame(tick);
    return () => {
      clearInterval(timer);
      cancelAnimationFrame(frame);
    };
  }, []);
  useEffect(() => {
    const refresh = () => {
      if (!document.hidden) router.refresh();
    };
    const timer = setInterval(refresh, 10000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);
  async function collect(id) {
    setBusy(id);
    try {
      const result = await updateKitchenLine(id, "served");
      setMessage(result.error ?? "Dish collected.");
      router.refresh();
    } catch {
      setMessage("Could not confirm collection.");
    } finally {
      setBusy(null);
    }
  }
  async function mark(id) {
    setBusy(id);
    try {
      const result = await changeTicket(id, kitchen ? "ready" : "served");
      setMessage(
        result.error ??
          (kitchen ? "Cooked. The waiter can collect this order." : "Order collected."),
      );
      router.refresh();
    } catch {
      setMessage("Connection interrupted. Refresh to check this ticket.");
    } finally {
      setBusy(null);
    }
  }
  return (
    <section
      className="dining-desk"
      aria-label={kitchen ? "Kitchen queue" : "Ready for collection"}
    >
      {!kitchen && <h2>Ready for collection</h2>}
      {!tickets.length && (
        <p>{kitchen ? "No orders waiting to be cooked." : "No orders waiting for collection."}</p>
      )}
      <div className={kitchen ? "kitchen-board" : ""}>
        {(kitchen ? ["submitted", "ready", "served"] : ["ready"]).map((status) => {
          const column = tickets.filter((t) => !kitchen || (t.status ?? "submitted") === status);
          return (
            <section key={status}>
              {kitchen && (
                <h2>
                  {
                    {
                      submitted: "To cook",
                      ready: "Ready for pickup",
                      served: "Collected · last 24h",
                    }[status]
                  }{" "}
                  ({column.length})
                </h2>
              )}
              {column.map((t) => {
                const seconds = Math.max(
                  0,
                  Math.floor(
                    ((t.cooked_at ? Date.parse(t.cooked_at) : now) - Date.parse(t.submitted_at)) /
                      1000,
                  ),
                );
                const late = status === "submitted" && seconds >= 720;
                return (
                  <article key={t.id} className={"dining-ticket" + (late ? " overdue" : "")}>
                    <header>
                      <strong>
                        Table {t.dining_sessions.restaurant_tables.number} ·{" "}
                        {t.dining_sessions.order_number
                          ? "FH-" +
                            String(t.dining_sessions.order_number).padStart(6, "0") +
                            " / R" +
                            t.round_number
                          : "Kitchen ticket"}
                      </strong>
                      <span>
                        {t.waiter_name} ·{" "}
                        {new Date(t.submitted_at).toLocaleTimeString("en-GB", {
                          timeZone: "Asia/Colombo",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </header>
                    {kitchen && now && (
                      <small>
                        {late ? "Overdue · " : ""}
                        {Math.floor(seconds / 60)}m {seconds % 60}s{" "}
                        {status === "submitted" ? "waiting" : "to cook"}
                      </small>
                    )}
                    <ul>
                      {t.dining_order_items
                        .filter((i) => kitchen || !i.preparation || i.preparation === "ready")
                        .map((i, n) => (
                          <li key={n}>
                            {i.quantity} × {i.name_snapshot}
                            {i.note && <small> · {i.note}</small>}
                            {!kitchen && i.preparation === "ready" && (
                              <button disabled={!!busy} onClick={() => collect(i.id)}>
                                Collect {i.name_snapshot}
                              </button>
                            )}
                          </li>
                        ))}
                    </ul>
                    {(kitchen
                      ? status === "submitted"
                      : !t.dining_order_items.some((i) => i.preparation)) && (
                      <button disabled={!!busy} onClick={() => mark(t.id)}>
                        {kitchen ? "Mark cooked" : "Mark collected"}
                      </button>
                    )}
                  </article>
                );
              })}
            </section>
          );
        })}
      </div>
      <p aria-live="polite">{message}</p>
    </section>
  );
}
