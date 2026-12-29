import { z } from "zod";

const money = /^\d{1,10}(?:\.\d{1,2})?$/;
const localDate = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const phone = /^\+[1-9]\d{7,14}$/;
const colombo = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Colombo",
  dateStyle: "short",
  timeStyle: "short",
});

export const writePayload = z.strictObject({
  id: z.uuid(),
  revision: z.number().int().positive().nullable(),
  action: z.enum(["draft", "publish", "unpublish"]),
  fields: z.record(z.string(), z.union([z.string(), z.boolean()])),
  images: z
    .array(
      z.strictObject({
        previous: z.number().int().min(0).max(19).nullable(),
        alt: z.string().trim().min(1).max(300),
      }),
    )
    .max(20),
});

export function colomboInput(value) {
  if (value === "infinity") return "";
  return value ? colombo.format(new Date(value)).replace(" ", "T") : "";
}

function parseField(field, input, categories) {
  if (field.type === "checkbox") return typeof input === "boolean" ? input : undefined;
  if (typeof input !== "string") return undefined;
  const value = input.trim();
  if (!value && field.type !== "select")
    return field.required ? undefined : (field.defaultValue ?? null);

  switch (field.type) {
    case "select":
      if (!value && field.defaultValue != null) return field.defaultValue;
      return Object.hasOwn(field.options, value) ? value : undefined;
    case "contents": {
      try {
        const lines = z
          .array(z.strictObject({ id: z.uuid(), quantity: z.number().int().min(1).max(999) }))
          .max(50)
          .parse(JSON.parse(value));
        return new Set(lines.map((line) => line.id)).size === lines.length ? lines : undefined;
      } catch {
        return undefined;
      }
    }
    case "category":
      return categories.includes(value) ? value : undefined;
    case "target":
      return value || null;
    case "money":
      return money.test(value) ? value : undefined;
    case "integer": {
      const number = Number(value);
      return /^\d+$/.test(value) && number >= field.min && number <= field.max ? number : undefined;
    }
    case "datetime-local": {
      if (field.name === "ends_at" && value === "infinity") return value;
      if (!localDate.test(value)) return undefined;
      const date = new Date(value + ":00+05:30");
      return Number.isFinite(date.valueOf()) && colomboInput(date) === value
        ? date.toISOString()
        : undefined;
    }
    case "tel":
      return phone.test(value) ? value : undefined;
    case "email":
      return z.email().max(254).safeParse(value.toLowerCase()).data;
    case "url": {
      try {
        const url = new URL(value);
        if (url.protocol === "https:" && !url.username && !url.password && value.length <= 2000)
          return url.href;
      } catch {
        /* Invalid input is handled below. */
      }
      return undefined;
    }
    default:
      return value.length >= (field.min ?? 1) && value.length <= (field.max ?? 160)
        ? value
        : undefined;
  }
}

export function validateFields(config, entries, categories = []) {
  const values = {};
  if (Object.keys(entries).length !== config.fields.length)
    return { error: "Check the editor fields." };
  for (const field of config.fields) {
    const value = parseField(field, entries[field.name], categories);
    if (value === undefined)
      return { error: "Check the value for " + field.label.toLowerCase() + "." };
    values[field.name] = value;
  }

  const pairs = [
    ["regular_price", "promotional_price"],
    ["regular_nightly_rate", "promotional_nightly_rate"],
  ];
  if (
    pairs.some(
      ([base, promo]) => values[promo] != null && Number(values[promo]) > Number(values[base]),
    )
  ) {
    return { error: "The promotional price must be at or below the regular price." };
  }
  if (values.max_adults > values.max_guests || values.max_children > values.max_guests) {
    return { error: "Adult and child limits must each fit within the total guest capacity." };
  }
  if (values.offer_type) {
    if (values.target_type !== "all" && !values.target_id)
      return { error: "Choose an existing item, category, or room for this offer." };
    if (values.starts_at >= values.ends_at) return { error: "The offer must end after it starts." };
    if (values.offer_type === "percentage" && Number(values.offer_value) > 100)
      return { error: "Use a percentage from 0 to 100." };
    if (values.offer_type === "quantity" && !values.minimum_quantity)
      return { error: "Enter the minimum quantity for this offer." };
    if (values.offer_type === "long_stay" && !values.minimum_nights)
      return { error: "Enter the minimum number of nights for this offer." };
  }
  return { values };
}

export function offerValueColumn(type) {
  if (type === "percentage") return "discount_percentage";
  if (type === "fixed_price") return "fixed_price";
  return "discount_amount";
}
