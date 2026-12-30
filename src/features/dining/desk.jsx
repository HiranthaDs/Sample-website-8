"use client";
import { DeleteEntry } from "@/components/admin/delete-entry";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { WorkspaceDialog } from "@/components/admin/workspace-dialog";
import { DishPicker } from "./dish-picker";
import { ArrowLeft, Plus, ReceiptText, ArrowLeftRight, Trash2 } from "lucide-react";
import Link from "next/link";
import { formatCurrency } from "@/lib/utils";
import { submitDining } from "./actions";

export function DiningDesk({ visits, dishes, manager, userId, view = "open", searchTerm = "" }) {
  const drafts = useRef({});
  const opener = useRef(null);
  const heading = useRef(null);
  const [filter, setFilter] = useState(searchTerm);
  const [pin, setPin] = useState("");
  const [review, setReview] = useState(false);
  const router = useRouter();
  const [selected, setSelected] = useState("");
  const [mode, setMode] = useState("");
  const [category, setCategory] = useState("");
  const active = visits.find((row) => row.id === selected);
  const [table, setTable] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState({});
  const [basket, setBasket] = useState({});
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [retry, setRetry] = useState(null);
  const storageKey = "yg-dining-pending-" + userId;
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const saved = JSON.parse(sessionStorage.getItem(storageKey));
        if (saved?.request_id) {
          setRetry(saved);
          setMessage("A previous request is awaiting confirmation.");
        }
      } catch {
        /* In-memory retry is available if browser storage is disabled. */
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [storageKey]);
  function remember(payload) {
    setRetry(payload);
    try {
      if (payload) sessionStorage.setItem(storageKey, JSON.stringify(payload));
      else sessionStorage.removeItem(storageKey);
    } catch {
      /* A request can still be retried in this tab. */
    }
  }
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) router.refresh();
    }, 20000);
    return () => clearInterval(timer);
  }, [router]);
  function choose(id) {
    if (!pending) drafts.current[selected] = { basket, table, phone, notes };
    const draft = drafts.current[id] ?? { basket: {}, table: "", phone: "" };
    setSelected(id);
    setReview(false);
    setCategory("");
    setSearch("");
    setTable(draft.table);
    setPhone(draft.phone);
    setBasket(draft.basket);
    setNotes(draft.notes ?? {});
    setMessage("");
    setRetry(null);
  }
  async function send(action) {
    if (pending) return;
    const lines = Object.entries(basket)
      .filter(([, quantity]) => quantity > 0)
      .map(([id, quantity]) => ({ id, quantity, note: notes[id] ?? "" }));
    if (!retry && action === "round" && !lines.length) {
      setMessage("Choose at least one dish.");
      return;
    }
    if (!retry && (!selected || action === "move") && !table.trim()) {
      setMessage("Enter the table number.");
      return;
    }
    const payload = retry ?? {
      action,
      visit: selected || crypto.randomUUID(),
      request_id: crypto.randomUUID(),
      expected_revision: active?.revision ?? 0,
      table_number: table.trim(),
      phone: phone.trim(),
      lines,
    };
    remember(payload);
    setPending(true);
    setMessage("");
    try {
      const result = await submitDining(payload, payload.action === "void" ? pin : undefined);
      if (result.error) {
        setMessage(result.error);
        if (!result.error.startsWith("Could not confirm")) remember(null);
        return;
      }
      remember(null);
      if (payload.action === "close") {
        router.push("/admin/restaurant/dine-in/receipt?id=" + result.id + "&print=1");
        return;
      }
      delete drafts.current[selected];
      setBasket({});
      setNotes({});
      setSelected("");
      setTable("");
      setPhone("");
      setCategory("");
      setSearch("");
      setReview(false);
      setMode("");
      setMessage(
        payload.action === "void"
          ? "Order removed."
          : payload.action === "move"
            ? "Table changed."
            : "Order received.",
      );
      router.refresh();
    } catch {
      setMessage("Connection interrupted. Retry to confirm the same order.");
    } finally {
      setPending(false);
    }
  }
  const picked = dishes.filter((dish) => basket[dish.id] > 0);
  const count = picked.reduce((sum, dish) => sum + basket[dish.id], 0);
  const estimate =
    picked.reduce(
      (sum, dish) =>
        sum +
        basket[dish.id] * Math.round(100 * Number(dish.promotional_price ?? dish.regular_price)),
      0,
    ) / 100;
  const tabs = { open: "Open", ready: "Ready", closed: "Closed", void: "Voided" };
  const visible = visits.filter(
    (visit) =>
      (view !== "ready" || isReady(visit)) &&
      [visit.restaurant_tables.number, tracking(visit), visit.receipt_number]
        .join(" ")
        .toLowerCase()
        .includes(filter.toLowerCase().trim()),
  );
  const entry = mode === "new" || mode === "items";
  const reference = active
    ? ["Table " + active.restaurant_tables.number, tracking(active)].filter(Boolean).join(" · ")
    : "New order";
  function open(event, id, nextMode) {
    opener.current = event.currentTarget;
    choose(id);
    setMode(nextMode);
  }
  function showReview() {
    if (!selected && !table.trim()) {
      setMessage("Enter the table number.");
      document.getElementById("dining-table-number")?.focus();
      return;
    }
    setMessage("");
    setReview(true);
  }
  useEffect(() => {
    if (mode) heading.current?.focus({ preventScroll: true });
  }, [mode, review]);
  const Title = manager ? "h2" : "h1";
  return (
    <div className="dining-desk service-desk">
      <header className="service-tools">
        <div className="service-title">
          <Title>{manager ? "Table orders" : "My tables"}</Title>
          <button disabled={!!retry} onClick={(e) => open(e, "", "new")}>
            <Plus size={18} aria-hidden="true" />
            New order
          </button>
        </div>
        <nav className="service-tabs" aria-label="Order status">
          {Object.entries(tabs).map(([id, label]) => (
            <Link key={id} href={"?view=" + id} aria-current={id === view ? "page" : undefined}>
              {label}
            </Link>
          ))}
        </nav>
        <input
          type="search"
          aria-label="Find order"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Find table, order or invoice"
        />
      </header>
      {!visible.length && (
        <p className="service-empty">
          {filter
            ? "No matching tables."
            : view === "ready"
              ? "No tables ready for collection."
              : "No " + (tabs[view] ?? "open").toLowerCase() + " tables."}
        </p>
      )}
      <div className="table-grid">
        {visible.map((visit) => {
          const lines = visit.dining_order_rounds.flatMap((round) => round.dining_order_items);
          const status =
            visit.status === "closed"
              ? "Closed"
              : visit.status === "void"
                ? "Voided"
                : isReady(visit)
                  ? "Ready to collect"
                  : "In progress";
          return (
            <button
              key={visit.id}
              disabled={!!retry}
              className={status === "Ready to collect" ? "table-ready" : ""}
              onClick={(e) => open(e, visit.id, "actions")}
            >
              <strong>
                {visit.source === "online" ? "Online · " : "Table "}
                {visit.restaurant_tables.number}
              </strong>
              {tracking(visit) && <small>{tracking(visit)}</small>}
              <span>
                {formatCurrency(
                  lines.reduce((n, i) => n + i.quantity * Math.round(i.unit_price * 100), 0) / 100,
                )}
              </span>
              <span className="table-status">{status}</span>
            </button>
          );
        })}
      </div>
      {mode && (
        <WorkspaceDialog
          title={review ? "Review order" : reference}
          returnFocus={opener}
          onDismiss={() => {
            if (!pending) setMode("");
          }}
        >
          <div className="dining-desk table-sheet">
            <fieldset disabled={pending || !!retry}>
              <div key={mode + review} className="table-sheet-body">
                <div className="sheet-step" tabIndex={-1} ref={heading}>
                  {review || (active && mode !== "actions") ? (
                    <button
                      aria-label="Back"
                      onClick={() => {
                        setMessage("");
                        if (review) setReview(false);
                        else setMode("actions");
                      }}
                    >
                      <ArrowLeft size={20} />
                    </button>
                  ) : null}
                  <strong>
                    {review
                      ? "Table " + (active?.restaurant_tables.number ?? table)
                      : {
                          actions: "Table actions",
                          items: "Add items",
                          move: "Change table",
                          close: "Close order",
                          void: "Delete order",
                          new: "Order details",
                        }[mode]}
                  </strong>
                </div>
                {mode === "actions" && (
                  <>
                    {active?.status === "open" && (
                      <div className="table-actions">
                        <button onClick={() => setMode("items")}>
                          <Plus />
                          Add items
                        </button>
                        <button onClick={() => setMode("move")}>
                          <ArrowLeftRight />
                          Change table
                        </button>
                        <button onClick={() => setMode("close")}>
                          <ReceiptText />
                          Close and print
                        </button>
                        <button
                          className="void-action"
                          onClick={() => {
                            setPin("");
                            setMode("void");
                          }}
                        >
                          <Trash2 />
                          Delete order
                        </button>
                      </div>
                    )}
                    {manager && active && ["closed", "void"].includes(active.status) && (
                      <DeleteEntry
                        code="restaurant"
                        table="dining_sessions"
                        label={reference}
                        id={active.id}
                        onDone={() => setSelected("")}
                      />
                    )}{" "}
                    {active?.status === "closed" && (
                      <Link
                        className="service-reprint"
                        href={"/admin/restaurant/dine-in/receipt?id=" + active.id + "&print=1"}
                      >
                        Reprint invoice
                      </Link>
                    )}
                    <details className="service-lines">
                      <summary>View ordered items</summary>
                      {active?.dining_order_rounds
                        .flatMap((r) => r.dining_order_items)
                        .map((i) => (
                          <p key={i.id}>
                            {i.quantity} × {i.name_snapshot} ·{" "}
                            {formatCurrency(i.unit_price * i.quantity)}
                          </p>
                        ))}
                    </details>
                  </>
                )}
                {(mode === "move" || (mode === "new" && !review)) && (
                  <label>
                    Table number
                    <input
                      id="dining-table-number"
                      value={table}
                      maxLength={20}
                      onChange={(e) => setTable(e.target.value)}
                    />
                  </label>
                )}
                {mode === "new" && !review && (
                  <details className="service-lines" open={phone ? true : undefined}>
                    <summary>Customer phone (optional)</summary>
                    <input
                      type="tel"
                      aria-label="Customer phone"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </details>
                )}
                {mode === "close" && <p>Close this table and issue its final receipt?</p>}
                {mode === "void" && (
                  <label>
                    Deletion PIN for {reference}
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                    />
                  </label>
                )}
                {entry && !review && (
                  <DishPicker
                    {...{ dishes, category, setCategory, search, setSearch, basket, setBasket }}
                  />
                )}
                {entry && review && (
                  <>
                    {picked.map((d) => (
                      <div key={d.id} className="review-line">
                        <strong>
                          {basket[d.id]} × {d.name}
                        </strong>
                        <span>
                          {formatCurrency(basket[d.id] * (d.promotional_price ?? d.regular_price))}
                        </span>
                        <input
                          aria-label={"Preparation note for " + d.name}
                          placeholder="Preparation note (optional)"
                          maxLength={500}
                          value={notes[d.id] ?? ""}
                          onChange={(e) => setNotes({ ...notes, [d.id]: e.target.value })}
                        />
                      </div>
                    ))}
                    <strong>Estimated total · {formatCurrency(estimate)}</strong>
                    <p>Final prices are checked when sent.</p>
                  </>
                )}
              </div>
              <div className="table-sheet-footer">
                {message && <p role="status">{message}</p>}
                {mode === "actions" && (
                  <button className="secondary" onClick={() => setMode("")}>
                    Done
                  </button>
                )}
                {mode === "move" && (
                  <button disabled={!table.trim()} onClick={() => send("move")}>
                    Confirm table change
                  </button>
                )}
                {mode === "close" && (
                  <button onClick={() => send("close")}>
                    {pending ? "Closing…" : "Close and print receipt"}
                  </button>
                )}
                {mode === "void" && (
                  <button className="confirm-void" onClick={() => send("void")}>
                    Confirm deletion
                  </button>
                )}
                {entry &&
                  (review ? (
                    <button onClick={() => send("round")}>
                      {pending ? "Sending…" : "Send order to kitchen"}
                    </button>
                  ) : (
                    <button disabled={!count} onClick={showReview}>
                      Review {count} {count === 1 ? "item" : "items"} · {formatCurrency(estimate)}
                    </button>
                  ))}
              </div>
            </fieldset>
            {retry && !pending && (
              <button onClick={() => send(retry.action)}>Retry saved request</button>
            )}
          </div>
        </WorkspaceDialog>
      )}
      {!mode && retry && !pending && (
        <button onClick={() => send(retry.action)}>Retry saved request</button>
      )}
      {!mode && message && <p role="status">{message}</p>}
    </div>
  );
}
function isReady(visit) {
  return visit.dining_order_rounds.some(
    (r) => r.status === "ready" || r.dining_order_items.some((i) => i.preparation === "ready"),
  );
}
function tracking(visit) {
  return visit.order_number ? "FH-" + String(visit.order_number).padStart(6, "0") : "";
}
