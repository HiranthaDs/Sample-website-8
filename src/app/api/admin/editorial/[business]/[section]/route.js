import { editorialPermissions } from "@/features/editorial/admin-data";
import { getEditorConfig } from "@/features/editorial/config";
import { saveEditorRecord } from "@/features/editorial/save-record";
import { getAdminSession, getScopedBusiness } from "@/lib/auth/require-admin";
import { isAllowedRequestOrigin } from "@/lib/security/request-origin";
import { createClient } from "@/lib/supabase/server";

function json(data, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request, { params }) {
  if (!isAllowedRequestOrigin(request))
    return json({ error: "The request origin is not allowed." }, 403);
  const { business: code, section } = await params;
  const config = getEditorConfig(code, section);
  if (!config) return json({ error: "Editor not found." }, 404);
  const admin = await getAdminSession(await createClient());
  if (admin.denied) return json({ error: "Sign in to your admin portal." }, 403);

  try {
    const business = await getScopedBusiness(admin, code);
    if (!business) return json({ error: "This portal is unavailable to your account." }, 403);
    const access = await editorialPermissions(admin, business.id, config);
    if (!access.write)
      return json({ error: "You do not have permission to edit this content." }, 403);
    const result = await saveEditorRecord(request, admin, business, config, access);
    if (result.error) return json({ error: result.error }, result.status);
    return json(result.data);
  } catch {
    return json({ error: "The editor is temporarily unavailable." }, 502);
  }
}
