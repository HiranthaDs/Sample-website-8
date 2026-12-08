import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

import { publicEnv } from "@/lib/env/public";
import { isAllowedRequestOrigin } from "@/lib/security/request-origin";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { changePasswordSchema } from "@/lib/validation/password";

export const runtime = "nodejs";

function json(body, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
}

export async function POST(request) {
  if (!isAllowedRequestOrigin(request))
    return json({ error: "The request origin is not allowed." }, 403);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return json({ error: "Send a JSON request." }, 415);
  }
  if (Number(request.headers.get("content-length") || 0) > 4096) {
    return json({ error: "The request is too large." }, 413);
  }

  const supabase = await createClient();
  const { data, error: claimsError } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  const email = data?.claims?.email;
  if (claimsError || !userId || typeof email !== "string") {
    return json({ error: "Sign in again before changing the password." }, 401);
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "The JSON request is invalid." }, 400);
  }

  const parsed = changePasswordSchema.safeParse(payload);
  if (!parsed.success) {
    return json(
      { error: "Check the password fields.", fields: parsed.error.flatten().fieldErrors },
      400,
    );
  }

  const verifier = createSupabaseClient(
    publicEnv.NEXT_PUBLIC_SUPABASE_URL,
    publicEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  const verification = await verifier.auth.signInWithPassword({
    email,
    password: parsed.data.currentPassword,
  });
  if (verification.error || verification.data.user?.id !== userId) {
    return json({ error: "The current password is incorrect." }, 400);
  }
  await verifier.auth.signOut();

  const admin = createAdminClient();
  const { data: current, error: currentError } = await admin.auth.admin.getUserById(userId);
  if (currentError || !current.user) {
    return json({ error: "The account could not be loaded." }, 500);
  }

  const { error: updateError } = await admin.auth.admin.updateUserById(userId, {
    password: parsed.data.newPassword,
    app_metadata: {
      ...current.user.app_metadata,
      must_change_password: false,
    },
  });
  if (updateError) {
    console.error("Password update failed", { code: updateError.code ?? "unknown" });
    return json({ error: "The password could not be changed." }, 500);
  }

  const { error: auditError } = await admin.from("audit_logs").insert({
    actor_id: userId,
    action: "profile.password_changed",
    entity_type: "profile",
    entity_id: userId,
    details: { forced_change_completed: data.claims.app_metadata?.must_change_password === true },
  });
  if (auditError) {
    console.error("Password audit write failed", { code: auditError.code ?? "unknown" });
  }

  return json({ message: "Password changed successfully." });
}
