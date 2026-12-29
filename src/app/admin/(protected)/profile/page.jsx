import { KeyRound, ShieldCheck } from "lucide-react";

import { InstallAppButton } from "@/components/admin/admin-app";
import { LogoutButton } from "@/components/admin/logout-button";
import { Badge } from "@/components/ui/badge";
import { safeAdminDestination } from "@/lib/auth/admin-destination";
import { requireAdmin } from "@/lib/auth/require-admin";
import { PasswordForm } from "./password-form";

export const metadata = { title: "Profile & security" };

export default async function ProfilePage({ searchParams }) {
  const query = await searchParams;
  const admin = await requireAdmin();
  const { data: profile } = await admin.supabase
    .from("profiles")
    .select("email, display_name, phone, locale")
    .eq("id", admin.userId)
    .single();

  const mustChangePassword = admin.claims.app_metadata?.must_change_password === true;

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-[var(--muted)]">Your account</p>
          <h1 className="font-display mt-1 text-4xl font-black tracking-[-0.055em] sm:text-5xl">
            Profile & security
          </h1>
        </div>
        <Badge tone={admin.isSuperAdmin ? "warning" : "info"}>
          {admin.isSuperAdmin ? "Super administrator" : "Administrator"}
        </Badge>
      </div>

      {(mustChangePassword || query?.required === "password") && (
        <div className="mt-8 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950">
          <ShieldCheck className="mt-0.5 size-5 shrink-0" />
          <div>
            <p className="font-bold">Replace your temporary password</p>
            <p className="mt-1 text-sm">
              Owner controls remain locked until you choose a private password known only to you.
            </p>
          </div>
        </div>
      )}

      <section className="mt-8 rounded-3xl border border-black/8 bg-white p-6 sm:p-8">
        <div className="flex items-center gap-4">
          <span className="grid size-12 place-items-center rounded-2xl bg-[var(--brand)]">
            <KeyRound className="size-5" />
          </span>
          <div>
            <h2 className="font-display text-2xl font-black">Change password</h2>
            <p className="text-sm text-[var(--muted)]">Signed in as {profile?.email}</p>
          </div>
        </div>
        <PasswordForm
          isRequired={mustChangePassword}
          nextPath={safeAdminDestination(query?.next)}
        />
      </section>
      <section className="settings-account-actions">
        <h2 className="settings-group-title">Workspace app</h2>
        <InstallAppButton />
        <LogoutButton />
      </section>
    </div>
  );
}
