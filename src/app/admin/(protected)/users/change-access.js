"use server";
import { z } from "zod";
import { requireSuperAdmin } from "@/lib/auth/require-admin";
export async function changeAccess(id, code, status) {
  const a = await requireSuperAdmin();
  if (
    a.claims.app_metadata?.must_change_password ||
    !z.uuid().safeParse(id).success ||
    !["active", "suspended"].includes(status)
  )
    return { error: "Check access settings." };
  const { data: r } = await a.supabase.from("roles").select("id").eq("code", code).single();
  if (code.startsWith("restaurant_")) {
    const { data: membership } = await a.supabase
      .from("business_memberships")
      .select("businesses!business_memberships_business_id_fkey(code)")
      .eq("id", id)
      .single();
    if (membership?.businesses?.code !== "restaurant")
      return { error: "This role belongs to Food Hut." };
  }
  if (!r) return { error: "Choose a valid role." };
  const { error } = await a.supabase
    .from("business_memberships")
    .update({ role_id: r.id, status })
    .eq("id", id);
  return error
    ? {
        error:
          "Access could not be changed. Preserve at least one active owner and check the business scope.",
      }
    : { ok: true };
}
