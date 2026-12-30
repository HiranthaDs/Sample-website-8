"use client";

import { Eye, EyeOff, LoaderCircle, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { SaveFeedback } from "@/components/admin/workspace-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function CreateAdminForm({ businesses, roles, owner = true }) {
  const router = useRouter();
  const [roleCode, setRoleCode] = useState(owner ? "business_admin" : "restaurant_waiter");
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState(null);
  const businessRequired = useMemo(() => roleCode !== "super_admin", [roleCode]);

  async function submit(event) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    const element = event.currentTarget;
    const form = new FormData(element);
    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.get("email"),
          displayName: form.get("displayName"),
          temporaryPassword: form.get("temporaryPassword"),
          roleCode,
          businessCode: businessRequired ? form.get("businessCode") : null,
        }),
      });
      const body = await response.json();
      if (!body || typeof body !== "object") throw new Error("Invalid account response");
      if (!response.ok) {
        setMessage({
          type: "error",
          text:
            typeof body.error === "string" ? body.error : "The administrator could not be created.",
        });
        return;
      }
      if (typeof body.message !== "string" || !body.message)
        throw new Error("Missing account confirmation");
      element.reset();
      setRoleCode(owner ? "business_admin" : "restaurant_waiter");
      setMessage({ type: "success", text: body.message });
      router.refresh();
    } catch {
      setMessage({
        type: "error",
        text: "Account creation could not be confirmed. Your details have been kept. Please retry or contact the site owner.",
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="grid gap-5 rounded-3xl border border-black/8 bg-white p-6 sm:p-8"
    >
      <div>
        <h2 className="font-display text-2xl font-black tracking-[-0.04em]">Account details</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          The person must change their temporary password after signing in.
        </p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="displayName">Full name</Label>
          <Input id="displayName" name="displayName" autoComplete="name" maxLength={100} required />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" autoComplete="off" required />
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="roleCode">Role</Label>
          <p>
            {
              {
                super_admin: "All businesses and account access",
                business_admin: "Manage one business",
                operations_staff: "Business operations",
                restaurant_cashier: "Food Hut orders and billing",
                restaurant_kitchen: "Kitchen dishes only",
                restaurant_waiter: "Assigned tables and receipts",
                content_editor: "Website and catalogue",
                viewer: "Read only",
              }[roleCode]
            }
          </p>
          <select
            id="roleCode"
            name="roleCode"
            value={roleCode}
            onChange={(event) => setRoleCode(event.target.value)}
            className="min-h-12 rounded-xl border border-[var(--line)] bg-white px-4 font-semibold focus:ring-2 focus:ring-[var(--focus)]"
          >
            {owner && <option value="super_admin">Super administrator — all businesses</option>}
            {roles
              .filter((role) => role.code !== "super_admin")
              .map((role) => (
                <option key={role.code} value={role.code}>
                  {role.name}
                </option>
              ))}
          </select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="businessCode">Business</Label>
          <select
            id="businessCode"
            name="businessCode"
            disabled={!businessRequired}
            required={businessRequired}
            className="min-h-12 rounded-xl border border-[var(--line)] bg-white px-4 font-semibold disabled:bg-neutral-100"
          >
            <option value="">Choose a business</option>
            {businesses.map((business) => (
              <option key={business.code} value={business.code}>
                {business.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="temporaryPassword">Temporary password</Label>
        <div className="relative">
          <Input
            id="temporaryPassword"
            name="temporaryPassword"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            minLength={12}
            maxLength={72}
            className="pr-12"
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            className="absolute top-1/2 right-1 grid size-10 -translate-y-1/2 place-items-center rounded-lg hover:bg-black/5"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
        <p className="text-xs text-[var(--muted)]">
          12–72 characters with uppercase, lowercase, number, and symbol. Share it outside chat and
          email where possible.
        </p>
      </div>
      <SaveFeedback
        message={message}
        title="Administrator added"
        onDismiss={() => setMessage(null)}
      />
      <Button type="submit" disabled={pending} className="sm:justify-self-start">
        {pending ? (
          <LoaderCircle className="size-4 animate-spin" />
        ) : (
          <UserPlus className="size-4" />
        )}
        {pending ? "Creating…" : "Create administrator"}
      </Button>
    </form>
  );
}
