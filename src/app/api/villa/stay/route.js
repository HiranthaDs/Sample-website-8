import { submissionHandler } from "@/lib/http/submission-handler";
import { createHash } from "node:crypto";
import { z } from "zod";

import { createAdminClient } from "@/lib/supabase/admin";
import { serverEnv } from "@/lib/env/server";
import { isAllowedRequestOrigin } from "@/lib/security/request-origin";
import { requestWhatsAppUrl } from "@/lib/contact/whatsapp";

const staySchema = z.strictObject({
  key: z.uuid(),
  room_id: z.uuid(),
  check_in: z.iso.date(),
  check_out: z.iso.date(),
  adults: z.number().int().min(1).max(50),
  children: z.number().int().min(0).max(50),
  name: z.string().trim().min(2).max(120),
  phone: z
    .string()
    .trim()
    .regex(/^\+[1-9]\d{7,14}$/),
  email: z.union([z.email().max(254), z.literal("")]),
  country: z.string().trim().max(100),
  arrival_time: z.union([z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), z.literal("")]),
  requests: z.string().trim().max(2000),
  consent: z.literal(true),
  turnstile: z.string().max(2048),
});

async function submit(request) {
  if (!isAllowedRequestOrigin(request))
    return Response.json({ error: "Request origin is not allowed." }, { status: 403 });
  if (Number(request.headers.get("content-length") || 0) > 8192)
    return Response.json({ error: "Request is too large." }, { status: 413 });
  let input;
  try {
    const raw = await request.text();
    if (raw.length > 8192)
      return Response.json({ error: "Request is too large." }, { status: 413 });
    input = staySchema.parse(JSON.parse(raw));
  } catch {
    return Response.json({ error: "Please check the stay and contact details." }, { status: 400 });
  }
  const { key, consent, turnstile, ...details } = input;
  details.email = details.email.toLowerCase();
  const arrival = Date.parse(`${details.check_in}T00:00:00Z`);
  const departure = Date.parse(`${details.check_out}T00:00:00Z`);
  if (
    !Number.isFinite(arrival) ||
    !Number.isFinite(departure) ||
    (departure - arrival) / 86400000 < 1 ||
    (departure - arrival) / 86400000 > 30
  )
    return Response.json({ error: "Choose a stay of 1 to 30 nights." }, { status: 400 });
  if (serverEnv.TURNSTILE_SECRET_KEY) {
    const result = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret: serverEnv.TURNSTILE_SECRET_KEY, response: turnstile }),
    });
    const verification = await result.json();
    if (!verification.success)
      return Response.json({ error: "Please complete the security check." }, { status: 400 });
  }
  const client = createAdminClient();
  const hash = createHash("sha256").update(JSON.stringify(details)).digest("hex");
  const fingerprint = createHash("sha256")
    .update(
      `${serverEnv.SUPABASE_SECRET_KEY}:${request.headers.get("cf-connecting-ip") || "local"}`,
    )
    .digest("hex");
  const { data: reference, error } = await client.rpc("submit_villa_stay", {
    p_request: details,
    p_key: key,
    p_hash: hash,
    p_fingerprint: fingerprint,
  });
  if (error) {
    if (error.code === "PGRST202")
      return Response.json(
        {
          error:
            "Stay requests are temporarily unavailable. Your details were not saved; please contact us directly.",
        },
        { status: 503 },
      );
    const expected =
      /unavailable|Invalid stay dates|capacity|Too many requests|different details/i.test(
        error.message,
      );
    return Response.json(
      { error: expected ? error.message : "We couldn't save the stay request. Please try again." },
      { status: expected ? 400 : 503 },
    );
  }
  const message = `Hello Yellow Girl Villa, I submitted stay request ${reference} for ${details.check_in} to ${details.check_out}. Please confirm availability.`;
  return Response.json(
    {
      reference,
      whatsappUrl: requestWhatsAppUrl(message),
    },
    { status: 201, headers: { "Cache-Control": "no-store" } },
  );
}

export const POST = submissionHandler(submit);
