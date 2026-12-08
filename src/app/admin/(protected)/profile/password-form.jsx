"use client";

import { Eye, EyeOff, LoaderCircle, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";

function PasswordField({ id, label, autoComplete }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          name={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          minLength={id === "currentPassword" ? undefined : 12}
          maxLength={72}
          className="pr-12"
          required
        />
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          className="absolute top-1/2 right-1 grid size-10 -translate-y-1/2 place-items-center rounded-lg hover:bg-black/5"
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
    </div>
  );
}

export function PasswordForm({ isRequired, nextPath }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState(null);

  async function submit(event) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/admin/profile/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentPassword: form.get("currentPassword"),
        newPassword: form.get("newPassword"),
        confirmPassword: form.get("confirmPassword"),
      }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const firstFieldError = Object.values(body.fields ?? {})
        .flat()
        .find(Boolean);
      setMessage({
        type: "error",
        text: firstFieldError || body.error || "Password change failed.",
      });
      setPending(false);
      return;
    }

    const supabase = createClient();
    await supabase.auth.refreshSession();
    event.currentTarget.reset();
    setPending(false);

    if (isRequired) {
      window.location.assign(nextPath);
      router.refresh();
      return;
    }
    setMessage({ type: "success", text: body.message });
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="mt-7 grid max-w-xl gap-5">
      <PasswordField
        id="currentPassword"
        label="Current password"
        autoComplete="current-password"
      />
      <PasswordField id="newPassword" label="New password" autoComplete="new-password" />
      <PasswordField
        id="confirmPassword"
        label="Confirm new password"
        autoComplete="new-password"
      />
      <p className="text-xs text-[var(--muted)]">
        Use 12–72 characters with uppercase, lowercase, a number, and a symbol.
      </p>
      {message && (
        <p
          role="status"
          className={`rounded-xl p-4 text-sm font-semibold ${
            message.type === "success" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"
          }`}
        >
          {message.text}
        </p>
      )}
      <Button type="submit" variant="yellow" disabled={pending} className="sm:justify-self-start">
        {pending ? <LoaderCircle className="size-4 animate-spin" /> : <Save className="size-4" />}
        {pending ? "Saving…" : "Save new password"}
      </Button>
    </form>
  );
}
