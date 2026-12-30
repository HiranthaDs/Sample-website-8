import { NextResponse } from "next/server";

import { getAdminSession } from "@/lib/auth/require-admin";
import { isAllowedRequestOrigin } from "@/lib/security/request-origin";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { createAdminSchema } from "@/lib/validation/admin-user";

export const runtime = "nodejs";

function json(body, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
}

async function findUserByEmail(admin, email) {
  for (let page = 1; page <= 20; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 100 });
    if (error) throw error;
    const match = data.users.find((user) => user.email?.toLowerCase() === email);
    if (match) return match;
    if (data.users.length < 100) return null;
  }
  throw new Error("Administrator lookup safety limit reached.");
}

async function createAccount(request) {
  if (!isAllowedRequestOrigin(request))
    return json({ error: "The request origin is not allowed." }, 403);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return json({ error: "Send a JSON request." }, 415);
  }
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 16_384) return json({ error: "The request is too large." }, 413);

  const session = await getAdminSession(await createClient());
  const caller =
    session.denied || session.claims.app_metadata?.must_change_password === true ? null : session;
  if (!caller) return json({ error: "An active owner account is required." }, 403);

  let payload;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "The JSON request is invalid." }, 400);
  }

  const parsed = createAdminSchema.safeParse(payload);
  if (!parsed.success) {
    return json(
      { error: "Check the administrator details.", fields: parsed.error.flatten().fieldErrors },
      400,
    );
  }

  const input = parsed.data;
  if (
    !caller.isSuperAdmin &&
    !(
      input.roleCode === "restaurant_waiter" &&
      input.businessCode === "restaurant" &&
      caller.memberships.some(
        (m) => m.businesses?.code === "restaurant" && m.roles?.code === "business_admin",
      )
    )
  )
    return json({ error: "Only an owner can grant this role." }, 403);
  try {
    const admin = createAdminClient();
    if (await findUserByEmail(admin, input.email)) {
      return json({ error: "An authentication account already uses this email." }, 409);
    }

    const { data: role, error: roleError } = await admin
      .from("roles")
      .select("id, scope, is_super_admin")
      .eq("code", input.roleCode)
      .single();
    if (roleError) throw roleError;

    let businessId = null;
    if (role.scope === "business") {
      const { data: business, error: businessError } = await admin
        .from("businesses")
        .select("id")
        .eq("code", input.businessCode)
        .eq("status", "active")
        .single();
      if (businessError) throw businessError;
      businessId = business.id;
    }

    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email: input.email,
      password: input.temporaryPassword,
      email_confirm: true,
      user_metadata: { display_name: input.displayName },
      app_metadata: { must_change_password: true },
    });
    if (createError) throw createError;

    const { error: membershipError } = await admin.from("business_memberships").insert({
      user_id: created.user.id,
      business_id: businessId,
      role_id: role.id,
      status: "active",
      invited_by: caller.userId,
      invited_at: new Date().toISOString(),
      accepted_at: new Date().toISOString(),
    });

    if (membershipError) {
      await admin.auth.admin.deleteUser(created.user.id);
      throw membershipError;
    }

    const { error: auditError } = await admin.from("audit_logs").insert({
      business_id: businessId,
      actor_id: caller.userId,
      action: "membership.create_admin",
      entity_type: "profile",
      entity_id: created.user.id,
      details: { role_code: input.roleCode, business_code: input.businessCode },
    });
    if (auditError) throw auditError;

    return json({ message: "Administrator created. Share the temporary password securely." }, 201);
  } catch (error) {
    console.error("Administrator creation failed", { code: error.code ?? "unknown" });
    return json({ error: "The administrator could not be created. No password was logged." }, 500);
  }
}

// Include authentication and client initialization in the JSON error boundary.
export async function POST(request) {
  try {
    return await createAccount(request);
  } catch {
    return json(
      {
        error:
          "Account management is temporarily unavailable. Please retry or contact the site owner.",
      },
      503,
    );
  }
}
