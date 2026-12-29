import { z } from "zod";
import { getAdminSession, getScopedBusiness } from "@/lib/auth/require-admin";
import { isAllowedRequestOrigin } from "@/lib/security/request-origin";
import { createClient } from "@/lib/supabase/server";

import { receptionBookingSchema } from "@/features/villa/reception-validation";

const schema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("amount"),
    booking: z.uuid(),
    total: z.string().regex(/^\d{1,10}(\.\d{1,2})?$/),
  }),
  z.strictObject({
    action: z.literal("status"),
    booking: z.uuid(),
    status: z.enum([
      "contacted",
      "confirmed",
      "rejected",
      "cancelled",
      "checked_in",
      "checked_out",
      "no_show",
    ]),
    unit: z.union([z.uuid(), z.null()]),
  }),
  z.strictObject({
    action: z.literal("unit"),
    room: z.uuid(),
    code: z.string().trim().min(1).max(40),
    name: z.string().trim().min(1).max(100),
  }),
  z.strictObject({
    action: z.literal("block"),
    unit: z.uuid(),
    start: z.iso.date(),
    end: z.iso.date(),
    reason: z.string().trim().min(2).max(500),
  }),
  z.strictObject({ action: z.literal("unblock"), block: z.uuid() }),
]);

export async function POST(request) {
  if (!isAllowedRequestOrigin(request))
    return Response.json({ error: "Origin not allowed." }, { status: 403 });
  if (Number(request.headers.get("content-length") || 0) > 16384)
    return Response.json({ error: "Too large." }, { status: 413 });
  const admin = await getAdminSession(await createClient());
  if (admin.denied) return Response.json({ error: "Sign in first." }, { status: 403 });
  const business = await getScopedBusiness(admin, "villa");
  if (
    !business ||
    (!admin.isSuperAdmin &&
      !admin.memberships.some(
        (m) =>
          m.business_id === business.id &&
          ["business_admin", "operations_staff"].includes(m.roles?.code),
      ))
  )
    return Response.json({ error: "You cannot manage bookings." }, { status: 403 });
  if (admin.claims.app_metadata?.must_change_password === true)
    return Response.json({ error: "Change your temporary password first." }, { status: 403 });
  let input;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).length > 16384)
      return Response.json({ error: "Too large." }, { status: 413 });
    const payload = JSON.parse(raw);
    input =
      payload.action === "create" ? receptionBookingSchema.parse(payload) : schema.parse(payload);
  } catch {
    return Response.json({ error: "Check the booking details." }, { status: 400 });
  }
  let result;
  if (input.action === "create") {
    const { action: _action, key, ...details } = input;
    result = await admin.supabase.rpc("create_admin_villa_booking", {
      p_request: details,
      p_key: key,
    });
  }
  if (input.action === "amount")
    result = await admin.supabase.rpc("set_villa_booking_amount", {
      p_booking: input.booking,
      p_total: input.total,
    });
  if (input.action === "status")
    result = await admin.supabase.rpc("transition_villa_booking", {
      p_booking: input.booking,
      p_status: input.status,
      p_unit: input.unit,
    });
  if (input.action === "unit") {
    const room = await admin.supabase
      .from("villa_room_types")
      .select("id")
      .eq("id", input.room)
      .eq("business_id", business.id)
      .maybeSingle();
    if (!room.data) return Response.json({ error: "Room not found." }, { status: 400 });
    result = await admin.supabase.from("villa_inventory_units").insert({
      business_id: business.id,
      room_type_id: input.room,
      code: input.code,
      name: input.name,
    });
  }
  if (input.action === "block") {
    if (input.end <= input.start)
      return Response.json({ error: "End must be after start." }, { status: 400 });
    const unit = await admin.supabase
      .from("villa_inventory_units")
      .select("id")
      .eq("id", input.unit)
      .eq("business_id", business.id)
      .maybeSingle();
    if (!unit.data) return Response.json({ error: "Unit not found." }, { status: 400 });
    result = await admin.supabase.from("villa_inventory_blocks").insert({
      business_id: business.id,
      inventory_unit_id: input.unit,
      blocked_range: `[${input.start},${input.end})`,
      reason: input.reason,
    });
  }
  if (input.action === "unblock") {
    result = await admin.supabase
      .from("villa_inventory_blocks")
      .update({ is_active: false })
      .eq("id", input.block)
      .eq("business_id", business.id);
  }
  if (result.error)
    return Response.json(
      {
        error:
          result.error.code === "23P01"
            ? "Those dates overlap an existing booking or block."
            : ["PGRST202", "42883"].includes(result.error.code)
              ? "The booking database update is required before saving."
              : "Booking could not be saved. Check rooms, guest capacity and dates, then try again.",
      },
      { status: 400 },
    );
  return Response.json(
    { ok: true, inquiry: input.action === "create" ? result.data : undefined },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function GET(request) {
  const admin = await getAdminSession(await createClient());
  if (admin.denied) return Response.json({ error: "Sign in first." }, { status: 403 });
  const business = await getScopedBusiness(admin, "villa");
  if (
    !business ||
    !(
      admin.isSuperAdmin ||
      admin.memberships.some(
        (m) =>
          m.business_id === business.id &&
          ["business_admin", "operations_staff"].includes(m.roles?.code),
      )
    )
  )
    return Response.json({ error: "Reception access required." }, { status: 403 });
  const params = new URL(request.url).searchParams;
  const start = z.iso.date().safeParse(params.get("start")),
    end = z.iso.date().safeParse(params.get("end"));
  if (!start.success || !end.success || start.data >= end.data)
    return Response.json({ error: "Choose a valid stay." }, { status: 400 });
  const occupied = new Set();
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await admin.supabase
      .from("villa_inventory_reservations")
      .select("id,inventory_unit_id")
      .eq("business_id", business.id)
      .eq("is_active", true)
      .overlaps("reserved_range", "[" + start.data + "," + end.data + ")")
      .order("id")
      .range(offset, offset + 499);
    if (error) return Response.json({ error: "Could not check availability." }, { status: 503 });
    for (const row of data) occupied.add(row.inventory_unit_id);
    if (data.length < 500) break;
  }
  return Response.json(
    { occupied: [...occupied] },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
