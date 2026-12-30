import { submissionHandler } from "@/lib/http/submission-handler";
import { createHash } from "node:crypto";
import { z } from "zod";

import { createAdminClient } from "@/lib/supabase/admin";
import { serverEnv } from "@/lib/env/server";
import { isAllowedRequestOrigin } from "@/lib/security/request-origin";
import { cosmeticsWhatsAppUrl } from "@/features/cosmetics/whatsapp";

const lineSchema = z.strictObject({
  item_id: z.uuid(),
  variant_id: z.union([z.uuid(), z.literal("")]),
  quantity: z.number().int().min(1).max(30),
  instructions: z.string().trim().max(1000),
});

const orderSchema = z.strictObject({
  key: z.uuid(),
  items: z.array(lineSchema).min(1).max(20),
  fulfillment: z.literal("delivery"),
  requested_for: z.string().max(40),
  payment_method: z.enum(["bank_transfer", "cod"]),
  phone2: z.union([z.string().regex(/^\+[1-9]\d{7,14}$/), z.literal("")]),
  name: z.string().trim().min(2).max(120),
  phone: z
    .string()
    .trim()
    .regex(/^(?:\+[1-9]\d{7,14}|0[1-9]\d{8})$/),
  email: z.union([z.email().max(254), z.literal("")]),
  address: z.string().trim().max(500),
  latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable(),
  maps_url: z.string().trim().max(500),
  instructions: z.string().trim().max(2000),
  consent: z.literal(true),
  turnstile: z.string().max(2048),
});

function validGoogleMapsUrl(value) {
  if (!value) return true;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      (url.hostname === "maps.app.goo.gl" ||
        (url.hostname === "www.google.com" && url.pathname.startsWith("/maps")) ||
        (url.hostname === "maps.google.com" && url.pathname.startsWith("/maps")))
    );
  } catch {
    return false;
  }
}

async function submit(request) {
  if (!isAllowedRequestOrigin(request))
    return Response.json({ error: "Request origin is not allowed." }, { status: 403 });
  if (Number(request.headers.get("content-length") || 0) > 16384)
    return Response.json({ error: "Request is too large." }, { status: 413 });

  let input;
  try {
    const raw = await request.text();
    if (raw.length > 16384)
      return Response.json({ error: "Request is too large." }, { status: 413 });
    input = orderSchema.parse(JSON.parse(raw));
  } catch {
    return Response.json({ error: "Please check the order and contact details." }, { status: 400 });
  }

  const { key, consent, turnstile, ...details } = input;
  details.email = details.email.toLowerCase();
  if (details.phone.startsWith("0")) details.phone = `+94${details.phone.slice(1)}`;
  if (
    new Set(details.items.map((item) => `${item.item_id}:${item.variant_id}`)).size !==
    details.items.length
  )
    return Response.json({ error: "Please combine duplicate products." }, { status: 400 });
  if (details.fulfillment === "delivery" && !details.address)
    return Response.json({ error: "Please add a delivery address." }, { status: 400 });
  if (
    (details.latitude === null) !== (details.longitude === null) ||
    !validGoogleMapsUrl(details.maps_url)
  )
    return Response.json({ error: "Please check the map pin." }, { status: 400 });
  if (details.requested_for) {
    const requested = Date.parse(details.requested_for);
    if (
      !Number.isFinite(requested) ||
      requested < Date.now() ||
      requested > Date.now() + 30 * 86400000
    )
      return Response.json({ error: "Choose a time within the next 30 days." }, { status: 400 });
  }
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
  const { data: reference, error } = await client.rpc("submit_cosmetics_order", {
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
            "Order requests are temporarily unavailable. Your details were not saved; please contact us directly.",
        },
        { status: 503 },
      );
    const expected = /unavailable|Choose|Invalid|Too many requests|different details/i.test(
      error.message,
    );
    return Response.json(
      { error: expected ? error.message : "We couldn't save the order request. Please try again." },
      { status: expected ? 400 : 503 },
    );
  }

  try {
    const { data: order } = await client
      .from("orders")
      .select(
        "id, estimated_total, currency, business_id, fulfillment_type, requested_for, customer_name_snapshot, customer_phone_snapshot, customer_email_snapshot, secondary_phone, payment_method, delivery_address, delivery_maps_url, special_instructions",
      )
      .eq("reference", reference)
      .single();
    if (!order) {
      return Response.json(
        { reference, estimatedTotal: null, currency: "LKR", whatsappUrl: null },
        { status: 201, headers: { "Cache-Control": "no-store" } },
      );
    }
    const { data: lines } = await client
      .from("order_items")
      .select("item_name_snapshot, variant_name_snapshot, quantity, unit_price, line_total")
      .eq("order_id", order.id)
      .order("created_at");
    const itemSummary = (lines ?? [])
      .map(
        (line) =>
          `${line.quantity} × ${line.item_name_snapshot}${line.variant_name_snapshot ? ` (${line.variant_name_snapshot})` : ""} — ${order.currency} ${line.unit_price} each, ${line.line_total} total`,
      )
      .join("\n");
    const delivery =
      order.fulfillment_type === "delivery"
        ? `\nDelivery address: ${order.delivery_address || "To confirm"}${order.delivery_maps_url ? `\nMap pin: ${order.delivery_maps_url}` : ""}`
        : "";
    const timing = order.requested_for
      ? `\nPreferred time: ${new Date(order.requested_for).toLocaleString("en-LK", { timeZone: "Asia/Colombo" })} (Sri Lanka time)`
      : "";
    const note = order.special_instructions ? `\nNotes: ${order.special_instructions}` : "";
    const message = `Hello Yellow Girl Cosmetics, I submitted order request ${reference}.\nName: ${order.customer_name_snapshot}\nPhone: ${order.customer_phone_snapshot}\nSecond phone: ${order.secondary_phone || "-"}\nEmail: ${order.customer_email_snapshot || "-"}\nPayment: ${order.payment_method}\nTotal: ${order.currency} ${order.estimated_total}\n${itemSummary}\nRequest: ${order.fulfillment_type}${timing}${delivery}${note}\nPlease confirm availability and the final total.`;
    return Response.json(
      {
        reference,
        estimatedTotal: order?.estimated_total ?? null,
        currency: order?.currency ?? "LKR",
        whatsappUrl: await cosmeticsWhatsAppUrl(message),
      },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    // The database already returned a saved reference. Optional handoff failures
    // must not turn that successful save into an unconfirmed checkout.
    return Response.json(
      { reference, estimatedTotal: null, currency: "LKR", whatsappUrl: null },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export const POST = submissionHandler(submit);
