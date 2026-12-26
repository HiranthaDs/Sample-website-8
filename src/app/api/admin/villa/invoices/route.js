import { z } from "zod";
import { getAdminSession, getScopedBusiness } from "@/lib/auth/require-admin";
import { createClient } from "@/lib/supabase/server";
import { isAllowedRequestOrigin } from "@/lib/security/request-origin";

export async function POST(request) {
  if (!isAllowedRequestOrigin(request))
    return Response.json({ error: "Origin not allowed." }, { status: 403 });
  const admin = await getAdminSession(await createClient());
  if (admin.denied || !(await getScopedBusiness(admin, "villa")))
    return Response.json({ error: "Access denied." }, { status: 403 });
  let input;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).length > 1024)
      return Response.json({ error: "Too large." }, { status: 413 });
    input = z.strictObject({ inquiry: z.uuid() }).parse(JSON.parse(raw));
  } catch {
    return Response.json({ error: "Choose a saved booking." }, { status: 400 });
  }
  const { data, error } = await admin.supabase.rpc("issue_villa_invoice", {
    p_inquiry: input.inquiry,
  });
  if (error)
    return Response.json(
      {
        error: ["PGRST202", "42883"].includes(error.code)
          ? "The invoice database update is required."
          : "Invoice could not be issued. Check your booking permissions and booking status.",
      },
      { status: 400 },
    );
  return Response.json({ id: data }, { headers: { "Cache-Control": "private, no-store" } });
}
