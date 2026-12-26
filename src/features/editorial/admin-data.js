import "server-only";

import { draftBucket, editorialPageKey, publicBucket } from "./config";
import { colomboInput, offerValueColumn } from "./validation";

export async function editorialPermissions(admin, businessId, config) {
  const ready = admin.claims.app_metadata?.must_change_password !== true;
  if (admin.isSuperAdmin) {
    return { read: true, write: ready, publish: ready, media: ready };
  }
  const roles = admin.memberships
    .filter((item) => item.business_id === businessId)
    .map((item) => item.role_id);
  if (!roles.length) return { read: false, write: false, publish: false, media: false };
  const { data, error } = await admin.supabase
    .from("role_permissions")
    .select("permissions(code)")
    .in("role_id", roles);
  if (error) throw new Error("Editor permissions could not be loaded.");
  const permissions = new Set(data.map((item) => item.permissions?.code));
  return {
    read: permissions.has(config.permission + ".read"),
    write: ready && permissions.has(config.permission + ".write"),
    publish: ready && permissions.has("content.publish"),
    media: ready && permissions.has("media.write"),
  };
}

export function isMissingEditorColumns(error) {
  return error?.code === "42703" || error?.code === "PGRST204";
}

export async function supportsEditorImages(supabase, business, config) {
  if (!config.maxImages || config.siteKind) return true;
  const { error } = await editorQuery(supabase, business, config, "editorial_images").limit(0);
  return !isMissingEditorColumns(error);
}

export function editorQuery(supabase, business, config, columns = "*") {
  let query = supabase.from(config.table).select(columns).eq("business_id", business.id);
  if (config.siteKind)
    query = query.eq("page_key", editorialPageKey).eq("draft_content->>kind", config.siteKind);
  if (config.table === "catalog_items")
    query = query.eq(
      "item_type",
      business.code === "restaurant" ? "restaurant_item" : "cosmetics_product",
    );
  if (config.table === "business_locations") query = query.eq("is_primary", true);
  return query;
}

export async function editorCategories(supabase, business) {
  const { data, error } = await supabase
    .from("catalog_categories")
    .select("id, name, publication_status")
    .eq("business_id", business.id)
    .neq("publication_status", "archived")
    .order("name");
  if (error) throw new Error("Categories could not be loaded.");
  return data;
}

async function allOfferRecords(supabase, business, table, itemType) {
  const rows = [];
  for (let offset = 0; ; offset += 500) {
    let query = supabase
      .from(table)
      .select("id, name, publication_status")
      .eq("business_id", business.id)
      .neq("publication_status", "archived")
      .order("name")
      .order("id");
    if (itemType) query = query.eq("item_type", itemType);
    const { data, error } = await query.range(offset, offset + 499);
    if (error) throw new Error("Offer records could not be loaded. Try again.");
    rows.push(...data);
    if (data.length < 500) return rows;
  }
}

export async function editorOfferTargets(supabase, business) {
  if (business.code === "villa")
    return {
      categories: [],
      items: [],
      rooms: await allOfferRecords(supabase, business, "villa_room_types"),
    };
  const [categories, items] = await Promise.all([
    allOfferRecords(supabase, business, "catalog_categories"),
    allOfferRecords(
      supabase,
      business,
      "catalog_items",
      business.code === "restaurant" ? "restaurant_item" : "cosmetics_product",
    ),
  ]);
  return { categories, items, rooms: [] };
}

export async function editorOfferTarget(supabase, business, offerId) {
  const { data, error } = await supabase
    .from("offer_targets")
    .select("target_type, category_id, catalog_item_id, room_type_id")
    .eq("business_id", business.id)
    .eq("offer_id", offerId)
    .maybeSingle();
  if (error) throw new Error("The offer target could not be loaded.");
  return data;
}

export function recordImages(record, config) {
  return (config.siteKind ? record?.draft_content?.images : record?.editorial_images) ?? [];
}

export function publicImageUrl(supabase, image) {
  return image?.bucket === publicBucket
    ? supabase.storage.from(publicBucket).getPublicUrl(image.path).data.publicUrl
    : null;
}

export async function imagePreviews(supabase, images) {
  const drafts = images.filter((image) => image.bucket === draftBucket);
  let signed = new Map();
  if (drafts.length) {
    const { data } = await supabase.storage.from(draftBucket).createSignedUrls(
      drafts.map((image) => image.path),
      900,
    );
    signed = new Map((data ?? []).map((image) => [image.path, image.signedUrl]));
  }
  return images.map((image) => ({
    alt: image.alt,
    bytes: image.bytes,
    url: publicImageUrl(supabase, image) ?? signed.get(image.path) ?? null,
  }));
}

export function editorInitialValues(config, record) {
  const source = config.siteKind
    ? {
        ...record?.draft_content,
        display_order: record?.draft_content?.display_order ?? record?.display_order,
      }
    : { ...record, ...(record?.details ?? {}) };
  if (config.table === "offers" && record) {
    const storedColumn = ["discount_percentage", "discount_amount", "fixed_price"].find(
      (key) => record[key] != null,
    );
    source.offer_type =
      storedColumn === offerValueColumn(record.offer_type)
        ? record.offer_type
        : {
            discount_percentage: "percentage",
            discount_amount: "fixed_discount",
            fixed_price: "fixed_price",
          }[storedColumn];
    source.offer_value = record[storedColumn];
  }
  return Object.fromEntries(
    config.fields.map((field) => {
      const value = source[field.name];
      if (field.type === "checkbox") return [field.name, Boolean(value)];
      if (field.type === "datetime-local") return [field.name, colomboInput(value)];
      return [
        field.name,
        String(
          value ??
            field.defaultValue ??
            (field.type === "select" ? Object.keys(field.options)[0] : ""),
        ),
      ];
    }),
  );
}
