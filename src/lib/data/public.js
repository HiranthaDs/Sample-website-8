import "server-only";

import { cache } from "react";

import { createPublicClient } from "@/lib/supabase/public";

async function withEditorialColumns(columns, build, extra = "editorial_images") {
  const result = await build(columns + ", " + extra);
  // Support rolling out the app and database as independently versioned artifacts.
  return result.error?.code === "42703" ? build(columns) : result;
}

export const getBusiness = cache(async (code) => {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("businesses")
    .select("id, code, name, status")
    .eq("code", code)
    .eq("status", "active")
    .single();

  if (error) return null;
  return data;
});

export const getPublishedCategories = cache(async (code) => {
  const business = await getBusiness(code);
  if (!business) return [];
  const query = (columns) =>
    createPublicClient()
      .from("catalog_categories")
      .select(columns)
      .eq("business_id", business.id)
      .eq("publication_status", "published")
      .order("display_order")
      .order("name")
      .limit(50);
  let result = await query(
    code === "cosmetics"
      ? "id, slug, name, description, display_order, editorial_images"
      : "id, slug, name, description, display_order",
  );
  if (code === "cosmetics" && ["42703", "PGRST204"].includes(result.error?.code))
    result = await query("id, slug, name, description, display_order");
  return result.data ?? [];
});

export const getPublishedCatalog = cache(
  async (code, itemType, homepage = false, excludeId = null) => {
    const business = await getBusiness(code);
    if (!business) return { business: null, items: [], categories: [] };

    const supabase = createPublicClient();
    const [{ data: items }, categories] = await Promise.all([
      withEditorialColumns(
        "id, category_id, slug, name, brand, short_description, regular_price, promotional_price, currency, availability_status, availability_note, is_featured, display_order",
        (columns) => {
          let query = supabase
            .from("catalog_items")
            .select(columns)
            .eq("business_id", business.id)
            .eq("item_type", itemType)
            .eq("publication_status", "published");
          if (excludeId) query = query.neq("id", excludeId).eq("availability_status", "available");
          if (homepage || excludeId) query = query.order("is_featured", { ascending: false });
          return query
            .order("display_order")
            .order("name")
            .order("id")
            .limit(excludeId ? 10 : homepage ? (code === "cosmetics" ? 8 : 3) : 100);
        },
      ),
      homepage || excludeId ? [] : getPublishedCategories(code),
    ]);

    if (["restaurant", "cosmetics"].includes(code) && items?.length) {
      const { data: variants } = await supabase
        .from("catalog_variants")
        .select(
          "id, item_id, name, regular_price, promotional_price, availability_status, stock_tracking_enabled, stock_quantity",
        )
        .in(
          "item_id",
          items.map((item) => item.id),
        )
        .order("display_order")
        .limit(250);
      const byItem = Map.groupBy(variants ?? [], (variant) => variant.item_id);
      return {
        business,
        items: items.map((item) => ({ ...item, variants: byItem.get(item.id) ?? [] })),
        categories,
      };
    }
    return { business, items: items ?? [], categories };
  },
);

export const getCatalogItem = cache(async (code, itemType, slug) => {
  const business = await getBusiness(code);
  if (!business) return null;

  const supabase = createPublicClient();
  const { data: item, error } = await withEditorialColumns(
    "id, business_id, category_id, slug, name, sku, brand, short_description, description, regular_price, promotional_price, currency, details, availability_status, availability_note, is_featured",
    (columns) =>
      supabase
        .from("catalog_items")
        .select(columns)
        .eq("business_id", business.id)
        .eq("item_type", itemType)
        .eq("slug", slug)
        .eq("publication_status", "published")
        .single(),
  );

  if (error) return null;

  const { data: variants } = await supabase
    .from("catalog_variants")
    .select(
      "id, name, sku, attributes, regular_price, promotional_price, availability_status, stock_tracking_enabled, stock_quantity, display_order",
    )
    .eq("item_id", item.id)
    .order("display_order")
    .limit(50);

  return { business, item, variants: variants ?? [] };
});

export const getPublishedRooms = cache(async (homepage = false, excludeId = null) => {
  const business = await getBusiness("villa");
  if (!business) return { business: null, rooms: [] };

  const supabase = createPublicClient();
  const { data } = await withEditorialColumns(
    "id, slug, name, short_description, regular_nightly_rate, promotional_nightly_rate, currency, max_guests, max_adults, max_children, bed_configuration, room_size_text, availability_note, is_featured, display_order",
    (columns) => {
      let query = supabase
        .from("villa_room_types")
        .select(columns)
        .eq("business_id", business.id)
        .eq("publication_status", "published");
      if (excludeId) query = query.neq("id", excludeId);
      if (homepage || excludeId) query = query.order("is_featured", { ascending: false });
      return query
        .order("display_order")
        .order("name")
        .order("id")
        .limit(excludeId ? 10 : homepage ? 3 : 50);
    },
  );

  return { business, rooms: data ?? [] };
});

export const getPublishedRoom = cache(async (slug) => {
  const business = await getBusiness("villa");
  if (!business) return null;

  const supabase = createPublicClient();
  const { data: room, error } = await withEditorialColumns(
    "id, slug, name, short_description, description, regular_nightly_rate, promotional_nightly_rate, currency, max_guests, max_adults, max_children, bed_configuration, room_size_text, availability_note, is_featured",
    (columns) =>
      supabase
        .from("villa_room_types")
        .select(columns)
        .eq("business_id", business.id)
        .eq("slug", slug)
        .eq("publication_status", "published")
        .single(),
    "editorial_images, amenities",
  );
  if (error) return null;

  const { data: amenityLinks } = await supabase
    .from("villa_room_amenities")
    .select("villa_amenities!villa_room_amenities_amenity_fkey(id, name, icon_name, display_order)")
    .eq("room_type_id", room.id)
    .limit(100);

  return {
    business,
    room,
    amenities: (amenityLinks ?? []).map((entry) => entry.villa_amenities).filter(Boolean),
  };
});

export const getActiveOffers = cache(async (code, homepage = false, slug = null) => {
  const business = await getBusiness(code);
  if (!business) return [];

  const supabase = createPublicClient();
  const now = new Date();
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(
    new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "Asia/Colombo" }).format(now),
  );
  const { data } = await withEditorialColumns(
    "id, slug, title, short_description, description, offer_type, discount_percentage, discount_amount, fixed_price, minimum_value, minimum_quantity, minimum_nights, starts_at, ends_at, terms, priority, is_featured",
    (columns) => {
      let query = supabase
        .from("offers")
        .select(columns)
        .eq("business_id", business.id)
        .eq("publication_status", "published")
        .lte("starts_at", now.toISOString())
        .gt("ends_at", now.toISOString())
        .or("applicable_days.is.null,applicable_days.cs.{" + day + "}");
      if (homepage) query = query.eq("homepage_visible", true);
      if (slug) query = query.eq("slug", slug);
      return query
        .order("priority", { ascending: false })
        .order("id")
        .limit(slug ? 1 : homepage ? 3 : 30);
    },
  );

  return data ?? [];
});

export const getPublishedLocation = cache(async (code) => {
  const business = await getBusiness(code);
  if (!business) return null;

  const supabase = createPublicClient();
  const { data } = await supabase
    .from("business_locations")
    .select(
      "id, name, address_line_1, address_line_2, city, district, postal_code, country, latitude, longitude, maps_url, directions_url, phone, whatsapp_number, email, contact_instructions, is_primary",
    )
    .eq("business_id", business.id)
    .eq("publication_status", "published")
    .eq("is_primary", true)
    .maybeSingle();

  return data ?? null;
});
