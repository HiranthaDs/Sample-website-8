"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { removeEntry } from "@/features/admin/delete";
import { WorkspaceDialog } from "./workspace-dialog";
export function DeleteEntry({ code, table, id, label, onDone }) {
  const router = useRouter();
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <>
      <button
        type="button"
        className="settings-section-button"
        onClick={() => {
          setError("");
          setOpen(true);
        }}
      >
        Delete {table === "customers" ? "customer" : "order"}
      </button>
      {open && (
        <WorkspaceDialog
          title={"Delete " + label + "?"}
          onDismiss={() => {
            if (!busy) setOpen(false);
          }}
        >
          <p>Remove from the list and retain linked history.</p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              const pin = new FormData(e.currentTarget).get("pin");
              setBusy(true);
              try {
                const problem = await removeEntry(code, table, id, pin);
                if (problem) setError(problem);
                else {
                  setOpen(false);
                  onDone?.();
                  router.refresh();
                }
              } catch {
                setError("Refresh to check the record.");
              } finally {
                setBusy(false);
              }
            }}
          >
            <label>
              Deletion PIN
              <input
                type="password"
                inputMode="numeric"
                name="pin"
                required
                maxLength={4}
                pattern="[0-9]{4}"
              />
            </label>
            <p role="alert">{error}</p>
            <div className="workspace-dialog-actions">
              <button type="button" onClick={() => setOpen(false)} disabled={busy}>
                Cancel
              </button>
              <button disabled={busy}>Confirm deletion</button>
            </div>
          </form>
        </WorkspaceDialog>
      )}
    </>
  );
}
