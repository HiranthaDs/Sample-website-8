import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { createClient } from "@/lib/supabase/server";

export async function getAdminSession(supabase) {
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  if (error || !userId) return { denied: "unauthenticated" };

  const [memberResult, profileResult] = await Promise.all([
    supabase
      .from("business_memberships")
      .select(
        "id, business_id, role_id, status, businesses!business_memberships_business_id_fkey(code, name), roles!business_memberships_role_id_fkey(code, name, is_super_admin)",
      )
      .eq("user_id", userId)
      .eq("status", "active"),
    supabase
      .from("profiles")
      .select("id, email, display_name, phone, locale, status")
      .eq("id", userId)
      .maybeSingle(),
  ]);

  const memberships = memberResult.data;
  const profile = profileResult.data;
  if (memberResult.error || !memberships?.length || profile?.status !== "active") {
    return { denied: "access_denied" };
  }

  return {
    supabase,
    userId,
    claims: data.claims,
    memberships,
    profile,
    isSuperAdmin: memberships.some(
      (membership) => membership.business_id == null && membership.roles?.is_super_admin,
    ),
  };
}

export const requireAdmin = cache(async () => {
  const admin = await getAdminSession(await createClient());
  if (admin.denied)
    redirect(
      admin.denied === "unauthenticated" ? "/admin/login" : "/admin/login?error=access_denied",
    );
  return admin;
});

export async function requireSuperAdmin() {
  const admin = await requireAdmin();
  if (!admin.isSuperAdmin) redirect("/admin?error=access_denied");
  return admin;
}

export async function getScopedBusiness(admin, businessCode) {
  if (
    !admin.isSuperAdmin &&
    !admin.memberships.some((membership) => membership.businesses?.code === businessCode)
  )
    return null;

  const { data: business } = await admin.supabase
    .from("businesses")
    .select("id, code, name")
    .eq("code", businessCode)
    .eq("status", "active")
    .maybeSingle();
  return business;
}

export async function requireBusinessAccess(businessCode) {
  const admin = await requireAdmin();
  const business = await getScopedBusiness(admin, businessCode);
  if (!business) redirect("/admin?error=access_denied");
  return { ...admin, business };
}
