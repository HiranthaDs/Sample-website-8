"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import {
  adminPortals,
  portalForDestination,
  safeAdminDestination,
} from "@/lib/auth/admin-destination";
import { getAdminSession, getScopedBusiness } from "@/lib/auth/require-admin";
import { createClient } from "@/lib/supabase/server";

const emailSchema = z.email().max(254);

export async function signInPortal(_previous, form) {
  const portal = form.get("portal");
  const owner = portal === "owner";
  if (!owner && !adminPortals.some(({ code }) => code === portal)) {
    return { error: "Choose an administrator portal." };
  }
  const email = emailSchema.safeParse(
    String(form.get("email") ?? "")
      .trim()
      .toLowerCase(),
  );
  const password = form.get("password");
  if (!email.success || typeof password !== "string" || !password.length || password.length > 256) {
    return { error: "Enter your administrator email address and password." };
  }

  const supabase = await createClient();
  let waiter = false;
  let kitchen = false;
  let cashier = false;
  let needsPassword = false;
  try {
    const { error } = await supabase.auth.signInWithPassword({ email: email.data, password });
    if (error) return { error: "Check your email address and password, then try again." };

    const admin = await getAdminSession(supabase);
    waiter =
      portal === "restaurant" &&
      admin.memberships?.every((m) => m.roles?.code === "restaurant_waiter");
    kitchen =
      portal === "restaurant" &&
      admin.memberships?.every((m) => m.roles?.code === "restaurant_kitchen");
    cashier =
      portal === "restaurant" &&
      admin.memberships?.some((m) => m.roles?.code === "restaurant_cashier");
    needsPassword = admin.claims?.app_metadata?.must_change_password === true;
    if (admin.denied || (owner ? !admin.isSuperAdmin : !(await getScopedBusiness(admin, portal)))) {
      await supabase.auth.signOut({ scope: "local" });
      return { error: "This account does not have access to this portal." };
    }
  } catch {
    return { error: "Sign-in is temporarily unavailable. Try again." };
  }

  const next = safeAdminDestination(form.get("next"));
  if (kitchen)
    redirect(
      needsPassword ? "/admin/profile?next=/admin/restaurant/kitchen" : "/admin/restaurant/kitchen",
    );
  if (cashier)
    redirect(
      needsPassword ? "/admin/profile?next=/admin/restaurant/orders" : "/admin/restaurant/orders",
    );
  if (waiter)
    redirect(
      needsPassword ? "/admin/profile?next=/admin/restaurant/dine-in" : "/admin/restaurant/dine-in",
    );
  if (owner) redirect(next === "/admin/users" ? next : "/admin");
  redirect(portalForDestination(next) === portal ? next : "/admin/" + portal);
}
