import { ShieldCheck, UserRound } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { requireSuperAdmin } from "@/lib/auth/require-admin";
import { formatDate } from "@/lib/utils";
import { CreateAdminForm } from "./create-admin-form";

export default async function AdministratorsPage() {
  const { supabase } = await requireSuperAdmin();
  const [{ data: businesses }, { data: roles }, { data: memberships }] = await Promise.all([
    supabase.from("businesses").select("id, code, name").eq("status", "active").order("code"),
    supabase
      .from("roles")
      .select("id, code, name, description, scope, is_super_admin")
      .order("name"),
    supabase
      .from("business_memberships")
      .select(
        "id, status, created_at, profiles!business_memberships_user_id_fkey(id, email, display_name, status), roles!business_memberships_role_id_fkey(code, name, is_super_admin), businesses!business_memberships_business_id_fkey(code, name)",
      )
      .order("created_at", { ascending: false }),
  ]);

  return (
    <div className="mx-auto max-w-7xl">
      <div>
        <p className="text-sm font-semibold text-[var(--muted)]">Owner controls</p>
        <h1 className="font-display mt-1 text-4xl font-black tracking-[-0.055em] sm:text-5xl">
          Administrators
        </h1>
        <p className="mt-3 max-w-2xl text-[var(--muted)]">
          Global super administrators can create other super administrators or assign a limited role
          to one business. Authorization is enforced in PostgreSQL, not hidden buttons.
        </p>
      </div>
      <div className="mt-8">
        <CreateAdminForm businesses={businesses ?? []} roles={roles ?? []} />
      </div>
      <section className="mt-8 rounded-3xl border border-black/8 bg-white p-5 sm:p-7">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-black tracking-[-0.04em]">Current access</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              The final active super administrator cannot be removed by the database.
            </p>
          </div>
          <Badge tone="info">{memberships?.length ?? 0} memberships</Badge>
        </div>
        <div className="mt-6 grid gap-3">
          {(memberships ?? []).map((membership) => (
            <article
              key={membership.id}
              className="flex flex-col gap-4 rounded-2xl border border-[var(--line)] p-4 sm:flex-row sm:items-center"
            >
              <span
                className={`grid size-11 place-items-center rounded-full ${membership.roles?.is_super_admin ? "bg-[var(--brand)]" : "bg-neutral-100"}`}
              >
                {membership.roles?.is_super_admin ? (
                  <ShieldCheck className="size-5" />
                ) : (
                  <UserRound className="size-5" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="truncate font-semibold">
                  {membership.profiles?.display_name || "Administrator"}
                </h3>
                <p className="truncate text-sm text-[var(--muted)]">{membership.profiles?.email}</p>
              </div>
              <div className="sm:text-right">
                <p className="text-sm font-semibold">{membership.roles?.name}</p>
                <p className="text-xs text-[var(--muted)]">
                  {membership.businesses?.name || "All businesses"} · added{" "}
                  {formatDate(membership.created_at)}
                </p>
              </div>
              <Badge tone={membership.status === "active" ? "success" : "warning"}>
                {membership.status}
              </Badge>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
