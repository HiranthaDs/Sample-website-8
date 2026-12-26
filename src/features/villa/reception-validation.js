import { z } from "zod";

export const receptionBookingSchema = z
  .strictObject({
    action: z.literal("create"),
    key: z.uuid(),
    name: z.string().trim().min(2).max(120),
    phone: z.string().regex(/^\+[1-9]\d{7,14}$/),
    email: z.union([z.email().max(254), z.literal("")]),
    country: z.string().trim().max(100),
    check_in: z.iso.date(),
    check_out: z.iso.date(),
    requests: z.string().trim().max(2000),
    rooms: z
      .array(
        z.strictObject({
          unit: z.uuid(),
          adults: z.number().int().min(1).max(50),
          children: z.number().int().min(0).max(50),
          agreed_total: z.union([z.string().regex(/^\d{1,10}(\.\d{1,2})?$/), z.literal("")]),
        }),
      )
      .min(1)
      .max(20),
  })
  .superRefine((value, context) => {
    const nights = (Date.parse(value.check_out) - Date.parse(value.check_in)) / 86400000;
    if (nights < 1 || nights > 365)
      context.addIssue({ code: "custom", message: "Choose a stay of 1–365 nights." });
    if (new Set(value.rooms.map((room) => room.unit)).size !== value.rooms.length)
      context.addIssue({ code: "custom", message: "Select each room once." });
  });
