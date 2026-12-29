"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { changeAccess } from "./change-access";
export function AccessControl({ membership, roles }) {
  const [role, setRole] = useState(membership.roles.code);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function save(status) {
    setBusy(true);
    try {
      const result = await changeAccess(membership.id, role, status);
      setMessage(result.error ?? "Access updated.");
      router.refresh();
    } catch {
      setMessage("Could not update access.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <details>
      <summary>Change access</summary>
      <label>
        Role
        <select value={role} onChange={(e) => setRole(e.target.value)}>
          {roles
            .filter((r) => r.scope === (membership.businesses ? "business" : "global"))
            .map((r) => (
              <option key={r.id} value={r.code}>
                {r.name}
              </option>
            ))}
        </select>
      </label>
      <button disabled={busy} onClick={() => save("active")}>
        Save access
      </button>
      <button
        disabled={busy}
        onClick={() => {
          if (confirm("Deactivate this membership?")) save("suspended");
        }}
      >
        Deactivate
      </button>
      <p role="status">{message}</p>
    </details>
  );
}
