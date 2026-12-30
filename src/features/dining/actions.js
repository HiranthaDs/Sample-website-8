"use server";

import { correctPin } from "@/lib/security/delete-pin";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireBusinessAccess } from "@/lib/auth/require-admin";
export async function changeTicket(ticket, next_status) {
  const { supabase } = await requireBusinessAccess("restaurant");
  const { error } = await supabase.rpc("dining_ticket_status", { ticket, next_status });
  return error
    ? { error: "This ticket could not be updated. Check its status and your permissions." }
    : { ok: true };
}

export async function submitDining(command, pin) {
  const a = await requireBusinessAccess("restaurant");
  const voiding = command?.action === "void";
  if (voiding && (!correctPin(pin) || a.claims.app_metadata?.must_change_password))
    return { error: "Incorrect PIN or temporary password." };
  const { data, error } = voiding
    ? await createAdminClient().rpc("confirm_dining_void", {
        actor: a.userId,
        visit: command.visit,
        request_id: command.request_id,
        expected_revision: command.expected_revision,
      })
    : await a.supabase.rpc("dining_command", command);
  if (!error) return { id: data };
  if (error.code === "P0001") return { error: error.message };
  if (error.code === "42501") return { error: "Your account cannot perform this action." };
  if (error.code === "23505")
    return { error: "The table or order has changed. Refresh to check it." };
  return { error: "Could not confirm the change. Check your connection and retry." };
}

export async function updateKitchenLine(line_id, next_status) {
  const { supabase } = await requireBusinessAccess("restaurant");
  const { error } = await supabase.rpc("dining_line_status", { line_id, next_status });
  return error
    ? { error: "The item changed or your account cannot update it. Refresh and check." }
    : { ok: true };
}
