import { z } from "zod";
import { getAdminSession, getScopedBusiness } from "@/lib/auth/require-admin";
import { createClient } from "@/lib/supabase/server";
import { isAllowedRequestOrigin } from "@/lib/security/request-origin";
export async function POST(request) {
  if (!isAllowedRequestOrigin(request))
    return Response.json({ error: "Origin not allowed." }, { status: 403 });
  const admin = await getAdminSession(await createClient());
  if (admin.denied || !(await getScopedBusiness(admin, "cosmetics")))
    return Response.json({ error: "Access denied." }, { status: 403 });
  let input;
  try {
    const text = await request.text();
    if (text.length > 512) throw Error();
    input = z
      .strictObject({ id: z.uuid(), status: z.enum(["pending", "paid", "cod"]) })
      .parse(JSON.parse(text));
  } catch {
    return Response.json({ error: "Invalid payment update." }, { status: 400 });
  }
  const { error } = await admin.supabase.rpc("set_cosmetics_payment", {
    p_order: input.id,
    p_status: input.status,
  });
  return error
    ? Response.json({ error: "Payment status could not be saved." }, { status: 400 })
    : Response.json({ saved: true });
}

export async function GET() {
  const admin = await getAdminSession(await createClient());
  if (admin.denied) return Response.json({ error: "Access denied." }, { status: 403 });
  const scope = await getScopedBusiness(admin, "cosmetics");
  if (!scope) return Response.json({ error: "Access denied." }, { status: 403 });
  const { data, error } = await admin.supabase
    .from("orders")
    .select("id,reference")
    .eq("business_id", scope.id)
    .is("removed_from_list_by", null)
    .eq("order_type", "cosmetics")
    .eq("status", "new")
    .order("created_at", { ascending: false })
    .limit(100);
  return error
    ? Response.json({ error: "Orders unavailable." }, { status: 503 })
    : Response.json({ orders: data }, { headers: { "Cache-Control": "private, no-store" } });
}
