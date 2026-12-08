import { createClient } from "@supabase/supabase-js";

for (const name of ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SECRET_KEY"]) {
  if (!process.env[name]) {
    console.error(`Missing required environment variable: ${name}`);
    process.exit(1);
  }
}

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } },
);

try {
  const [{ data: businesses, error: businessError }, { data: superAdmins, error: adminError }] =
    await Promise.all([
      supabase.from("businesses").select("code").eq("status", "active"),
      supabase
        .from("business_memberships")
        .select("id, roles!inner(is_super_admin)")
        .is("business_id", null)
        .eq("status", "active")
        .eq("roles.is_super_admin", true),
    ]);

  if (businessError) throw businessError;
  if (adminError) throw adminError;

  const expectedBusinesses = new Set(["restaurant", "villa", "cosmetics"]);
  const actualBusinesses = new Set((businesses ?? []).map((business) => business.code));
  if (
    actualBusinesses.size !== expectedBusinesses.size ||
    [...expectedBusinesses].some((code) => !actualBusinesses.has(code))
  ) {
    throw new Error("The three required active businesses are not configured.");
  }
  if (!superAdmins?.length) {
    throw new Error("No active global super administrator is configured.");
  }

  console.log(
    `Admin foundation verified: ${actualBusinesses.size} businesses and ${superAdmins.length} active global super administrator(s).`,
  );
} catch (error) {
  console.error("Admin foundation verification failed:", error.message);
  process.exit(1);
}
