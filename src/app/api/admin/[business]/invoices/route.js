import { z } from "zod";
import { getAdminSession, getScopedBusiness } from "@/lib/auth/require-admin";
import { createClient } from "@/lib/supabase/server";
import { isAllowedRequestOrigin } from "@/lib/security/request-origin";

export async function POST(request, { params }) {
  if (!isAllowedRequestOrigin(request))
    return Response.json({ error: "Origin not allowed." }, { status: 403 });
  const { business } = await params;
  if (!["restaurant", "cosmetics"].includes(business))
    return Response.json({ error: "Unknown business." }, { status: 404 });
  const admin = await getAdminSession(await createClient());
  if (admin.denied) return Response.json({ error: "Access denied." }, { status: 403 });
  const scope = await getScopedBusiness(admin, business);
  if (!scope) return Response.json({ error: "Access denied." }, { status: 403 });
  let input;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).length > 1024)
      return Response.json({ error: "Too large." }, { status: 413 });
    input = z
      .strictObject({
        order: z.uuid(),
        total: z.union([z.string().regex(/^\d{1,10}(\.\d{1,2})?$/), z.literal("")]),
      })
      .parse(JSON.parse(raw));
  } catch {
    return Response.json({ error: "Check the saved order and agreed amount." }, { status: 400 });
  }
  const { data, error } = await admin.supabase.rpc("issue_order_invoice", {
    p_business: scope.id,
    p_order: input.order,
    p_total: input.total || null,
  });
  if (error)
    return Response.json(
      {
        error: ["PGRST202", "42883"].includes(error.code)
          ? "The invoice database update is required."
          : "Invoice could not be issued. Check permissions, saved item totals and order status.",
      },
      { status: 400 },
    );
  return Response.json({ id: data }, { headers: { "Cache-Control": "private, no-store" } });
}
