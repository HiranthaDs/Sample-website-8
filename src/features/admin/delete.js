"use server";
import { z } from "zod";
import { requireBusinessAccess } from "@/lib/auth/require-admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { correctPin } from "@/lib/security/delete-pin";
export async function removeEntry(code, table, id, pin) {
  if (
    !["villa", "restaurant", "cosmetics"].includes(code) ||
    !["customers", "orders", "dining_sessions"].includes(table) ||
    !z.uuid().safeParse(id).success ||
    (table === "dining_sessions" && code !== "restaurant")
  )
    return "Invalid record.";
  const a = await requireBusinessAccess(code);
  if (
    a.claims.app_metadata?.must_change_password ||
    !(
      a.isSuperAdmin ||
      a.memberships.some(
        (m) => m.business_id === a.business.id && m.roles?.code === "business_admin",
      )
    )
  )
    return "Business administrator access required.";
  if (!correctPin(pin)) return "Incorrect PIN.";
  let q = createAdminClient()
    .from(table)
    .update({ removed_from_list_by: a.userId })
    .eq("business_id", a.business.id)
    .eq("id", id)
    .is("removed_from_list_by", null);
  if (table === "orders") q = q.eq("order_type", code);
  if (table === "orders" && code === "restaurant")
    q = q.in("status", ["new", "contacted", "cancelled", "rejected", "completed"]);
  if (table === "dining_sessions") q = q.in("status", ["closed", "void"]);
  const { data, error } = await q.select("id").maybeSingle();
  return error || !data ? "Unable to delete. Finish active service or refresh the list." : null;
}
