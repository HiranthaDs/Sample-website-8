import { ShieldCheck, UserRound } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDate } from "@/lib/utils";
import { AccessControl } from "./access-control";
import { CreateAdminForm } from "./create-admin-form";

export default async function AdministratorsPage() {
  const account = await requireAdmin();
  const { supabase } = account;
  if (
    !account.isSuperAdmin &&
    !account.memberships.some(
      (m) => m.businesses?.code === "restaurant" && m.roles?.code === "business_admin",
    )
  )
    return <p>Account management access required.</p>;

  let membershipReader;
  try {
    membershipReader = account.isSuperAdmin ? supabase : createAdminClient();
  } catch {
    return (
      <section className="settings-page-heading">
        <h1>Accounts</h1>
        <p role="alert">
          Account management is temporarily unavailable. The site owner needs to configure the
          Supabase server secret in the deployed Worker and retry.
        </p>
      </section>
    );
  }
  const membershipsQuery = membershipReader
    .from("business_memberships")
    .select(
      "id, status, created_at, profiles!business_memberships_user_id_fkey(id, email, display_name, status), roles!business_memberships_role_id_fkey(code, name, is_super_admin), businesses!business_memberships_business_id_fkey(code, name)",
    );
  if (!account.isSuperAdmin)
    membershipsQuery.eq(
      "business_id",
      account.memberships.find(
        (m) => m.businesses?.code === "restaurant" && m.roles?.code === "business_admin",
      ).business_id,
    );
  let businesses, roles, memberships;
  try {
    const results = await Promise.all([
      supabase.from("businesses").select("id, code, name").eq("status", "active").order("code"),
      supabase
        .from("roles")
        .select("id, code, name, description, scope, is_super_admin")
        .order("name"),
      membershipsQuery.order("created_at", { ascending: false }),
    ]);
    if (results.some((result) => result.error)) throw new Error("Account lookup failed");
    [businesses, roles, memberships] = results.map((result) => result.data);
  } catch {
    return (
      <section className="settings-page-heading">
        <h1>Accounts</h1>
        <p role="alert">
          Account management could not load. Check the server configuration and account permissions,
          then reload this page.
        </p>
      </section>
    );
  }

  return (
    <div className="mx-auto max-w-7xl">
      <div>
        <p className="text-sm font-semibold text-[var(--muted)]">Owner controls</p>
        <h1 className="font-display mt-1 text-4xl font-black tracking-[-0.055em] sm:text-5xl">
          Accounts
        </h1>
        <p className="mt-3 max-w-2xl text-[var(--muted)]">
          Manage administrator access across your businesses.
        </p>
      </div>
      <details className="settings-disclosure">
        <summary>Create account</summary>
        <CreateAdminForm
          businesses={(businesses ?? []).filter(
            (b) => account.isSuperAdmin || b.code === "restaurant",
          )}
          roles={(roles ?? []).filter(
            (r) => account.isSuperAdmin || r.code === "restaurant_waiter",
          )}
          owner={account.isSuperAdmin}
        />
      </details>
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
              {account.isSuperAdmin && (
                <AccessControl membership={membership} roles={roles ?? []} />
              )}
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
