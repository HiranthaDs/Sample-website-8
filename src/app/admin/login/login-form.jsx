"use client";

import { Eye, EyeOff } from "lucide-react";
import { useActionState, useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signInPortal } from "./portal-action";

const subscribe = () => () => {};

export function LoginForm({ portal, nextPath }) {
  const [showPassword, setShowPassword] = useState(false);
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const permalink = "/admin/login?" + new URLSearchParams({ portal, next: nextPath });
  const [state, action, pending] = useActionState(signInPortal, null, permalink);

  return (
    <form action={action} className="mt-4 grid gap-5">
      <input type="hidden" name="portal" value={portal} />
      <input type="hidden" name="next" value={nextPath} />
      <div className="grid gap-2">
        <Label htmlFor="email">Email address</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          maxLength={254}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="password">Password</Label>
        <div className="relative">
          <Input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            className="pr-12"
            required
            maxLength={256}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            disabled={!hydrated}
            className="absolute inset-y-0 right-0 grid w-11 place-items-center"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </div>
      {state?.error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-900">
          {state.error}
        </p>
      )}
      <Button className="w-full" variant="yellow" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
