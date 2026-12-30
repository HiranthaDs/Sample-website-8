import { z } from "zod";
import { getAdminSession, getScopedBusiness } from "@/lib/auth/require-admin";
import { createClient } from "@/lib/supabase/server";
import { isAllowedRequestOrigin } from "@/lib/security/request-origin";

async function scope() {
  const admin = await getAdminSession(await createClient());
  if (admin.denied) return null;
  const business = await getScopedBusiness(admin, "restaurant");
  return business ? { ...admin, business } : null;
}

export async function GET() {
  const admin = await scope();
  if (!admin) return Response.json({ error: "Access denied." }, { status: 403 });
  const [count, latest] = await Promise.all([
    admin.supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("business_id", admin.business.id)
      .is("removed_from_list_by", null)
      .eq("order_type", "restaurant")
      .eq("status", "new"),
    admin.supabase
      .from("orders")
      .select("reference, created_at")
      .eq("business_id", admin.business.id)
      .is("removed_from_list_by", null)
      .eq("order_type", "restaurant")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (count.error || latest.error)
    return Response.json({ error: "Alerts unavailable." }, { status: 503 });
  return Response.json(
    { newCount: count.count || 0, latest: latest.data },
    { headers: { "Cache-Control": "no-store" } },
  );
}

const actionSchema = z.strictObject({
  orderId: z.uuid(),
  status: z.enum([
    "contacted",
    "confirmed",
    "preparing",
    "ready",
    "completed",
    "cancelled",
    "rejected",
  ]),
});

export async function PATCH(request) {
  if (!isAllowedRequestOrigin(request))
    return Response.json({ error: "Request origin is not allowed." }, { status: 403 });
  const admin = await scope();
  if (!admin) return Response.json({ error: "Access denied." }, { status: 403 });
  let input;
  try {
    const raw = await request.text();
    if (raw.length > 1024) throw new Error("large");
    input = actionSchema.parse(JSON.parse(raw));
  } catch {
    return Response.json({ error: "Invalid order action." }, { status: 400 });
  }
  const { data: existing } = await admin.supabase
    .from("orders")
    .select("id")
    .eq("id", input.orderId)
    .eq("business_id", admin.business.id)
    .is("removed_from_list_by", null)
    .eq("order_type", "restaurant")
    .maybeSingle();
  if (!existing) return Response.json({ error: "Order unavailable." }, { status: 404 });
  const { error } = await admin.supabase.rpc("transition_restaurant_order", {
    p_order: input.orderId,
    p_status: input.status,
  });
  if (error)
    return Response.json(
      {
        error: /Invalid order transition|Order unavailable/.test(error.message)
          ? error.message
          : "Could not update the order.",
      },
      { status: 400 },
    );
  return Response.json({ ok: true });
}
