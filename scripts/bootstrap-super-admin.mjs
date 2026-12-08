import { createClient } from "@supabase/supabase-js";

const required = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
  "BOOTSTRAP_ADMIN_EMAIL",
  "BOOTSTRAP_ADMIN_PASSWORD",
];

for (const name of required) {
  if (!process.env[name]) {
    console.error(`Missing required environment variable: ${name}`);
    process.exit(1);
  }
}

if (process.env.CI) {
  console.error("Initial super administrator bootstrap is disabled in CI.");
  process.exit(1);
}

const email = process.env.BOOTSTRAP_ADMIN_EMAIL.trim().toLowerCase();
const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;

if (!/^\S+@\S+\.\S+$/.test(email)) {
  console.error("The administrator email is invalid.");
  process.exit(1);
}

if (password.length < 12) {
  console.error("The administrator password must be at least 12 characters.");
  process.exit(1);
}

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  },
);

async function findUserByEmail(targetEmail) {
  for (let page = 1; page <= 20; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 100 });
    if (error) throw error;

    const match = data.users.find((user) => user.email?.toLowerCase() === targetEmail);
    if (match) return match;
    if (data.users.length < 100) return null;
  }

  throw new Error("User lookup exceeded the bootstrap safety pagination limit.");
}

try {
  let user = await findUserByEmail(email);
  let created = false;

  if (!user) {
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { display_name: "Yellow Girl Owner" },
    });
    if (error) throw error;
    user = data.user;
    created = true;
  }

  const { data: role, error: roleError } = await supabase
    .from("roles")
    .select("id")
    .eq("code", "super_admin")
    .single();
  if (roleError) throw roleError;

  const { data: existingMembership, error: membershipReadError } = await supabase
    .from("business_memberships")
    .select("id, role_id, status")
    .eq("user_id", user.id)
    .is("business_id", null)
    .maybeSingle();
  if (membershipReadError) throw membershipReadError;

  if (existingMembership) {
    const { error } = await supabase
      .from("business_memberships")
      .update({
        role_id: role.id,
        status: "active",
        accepted_at: new Date().toISOString(),
      })
      .eq("id", existingMembership.id);
    if (error) throw error;
  } else {
    const { error } = await supabase.from("business_memberships").insert({
      user_id: user.id,
      business_id: null,
      role_id: role.id,
      status: "active",
      accepted_at: new Date().toISOString(),
    });
    if (error) throw error;
  }

  const { error: auditError } = await supabase.from("audit_logs").insert({
    business_id: null,
    actor_id: user.id,
    action: "membership.bootstrap_super_admin",
    entity_type: "profile",
    entity_id: user.id,
    details: { created_auth_user: created },
  });
  if (auditError) throw auditError;

  console.log(
    created
      ? "Initial super administrator created and assigned."
      : "Existing administrator promoted to the global super administrator role.",
  );
} catch (error) {
  console.error("Super administrator bootstrap failed:", error.message);
  process.exit(1);
}
