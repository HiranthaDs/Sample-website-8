import "server-only";

import { cache } from "react";

import { getBusiness } from "@/lib/data/public";
import { createPublicClient } from "@/lib/supabase/public";
import { editorialPageKey } from "./config";

export const getPublishedEditorial = cache(async (code, kind, limit = 30, id = null) => {
  const business = await getBusiness(code);
  if (!business) return [];

  const supabase = createPublicClient();
  let query = supabase
    .from("page_sections")
    .select("id, published_content")
    .eq("business_id", business.id)
    .eq("page_key", editorialPageKey)
    .eq("publication_status", "published")
    .eq("published_content->>kind", kind)
    .eq("is_visible", true)
    .order("display_order")
    .order("id")
    .limit(limit);
  if (id) query = query.eq("id", id);
  if (kind === "events") {
    query = query.or(
      "published_content->>event_at.is.null,published_content->>event_at.gte." +
        new Date().toISOString(),
    );
  }
  const { data } = await query;
  return (data ?? []).map(({ id, published_content }) => ({ ...published_content, id }));
});

export async function publishedInclusions(code, contents) {
  if (!Array.isArray(contents) || !contents.length) return [];
  const business = await getBusiness(code);
  if (!business) return [];
  const { data } = await createPublicClient()
    .from(code === "villa" ? "villa_room_types" : "catalog_items")
    .select("id,name,slug,editorial_images")
    .eq("business_id", business.id)
    .eq("publication_status", "published")
    .in(
      "id",
      contents.slice(0, 50).map((line) => line.id),
    );
  const rows = new Map((data ?? []).map((row) => [row.id, row]));
  return contents.flatMap((line) =>
    rows.has(line.id) ? [{ ...rows.get(line.id), quantity: line.quantity }] : [],
  );
}

export async function catalogOfferPhoto(offer, code = "cosmetics") {
  if (!offer) return null;
  const business = await getBusiness(code);
  if (!business) return null;
  const client = createPublicClient();
  const { data: targets } = await client
    .from("offer_targets")
    .select("target_type,catalog_item_id,category_id")
    .eq("business_id", business.id)
    .eq("offer_id", offer.id)
    .limit(1);
  const target = targets?.[0];
  if (!target || !["category", "catalog_item"].includes(target.target_type)) return null;
  let products = client
    .from("catalog_items")
    .select("editorial_images")
    .eq("business_id", business.id)
    .eq("publication_status", "published")
    .eq("item_type", code === "restaurant" ? "restaurant_item" : "cosmetics_product")
    .not("editorial_images->0", "is", null);
  if (target.target_type === "catalog_item") products = products.eq("id", target.catalog_item_id);
  if (target.target_type === "category") products = products.eq("category_id", target.category_id);
  const { data } = await products.order("display_order").order("id").limit(1);
  return data?.[0]?.editorial_images?.[0] ?? null;
}
