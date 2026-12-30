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
  return ["42703", "PGRST204", "PGRST205"].includes(error?.code);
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

export function editorCategories(supabase, business) {
  return allOfferRecords(supabase, business, "catalog_categories");
}

async function allOfferRecords(
  supabase,
  business,
  table,
  itemType,
  columns = "id, name, publication_status",
) {
  const rows = [];
  for (let offset = 0; ; offset += 500) {
    let query = supabase
      .from(table)
      .select(columns)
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

export async function workspaceItems(supabase, business) {
  const rooms = business.code === "villa";
  const table = rooms ? "villa_room_types" : "catalog_items";
  const type = rooms
    ? null
    : business.code === "restaurant"
      ? "restaurant_item"
      : "cosmetics_product";
  const config = { table, maxImages: 1 };
  const hasImages = await supportsEditorImages(supabase, business, config);
  const columns =
    "id,name,publication_status,revision,display_order," +
    (rooms ? "regular_nightly_rate" : "regular_price") +
    (hasImages ? ",editorial_images" : "") +
    (business.code === "restaurant" ? ",category_id" : "");
  const rows = await allOfferRecords(supabase, business, table, type, columns);
  const covers = rows.map((row) => row.editorial_images?.[0]).filter(Boolean);
  const previews = await imagePreviews(supabase, covers);
  const urls = new Map(covers.map((image, index) => [image.path, previews[index].url]));
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    publication_status: row.publication_status,
    revision: row.revision,
    display_order: row.display_order,
    category_id: row.category_id ?? null,
    price: row.regular_nightly_rate ?? row.regular_price,
    image: urls.get(row.editorial_images?.[0]?.path) ?? null,
  }));
}

export async function editorOfferTargets(supabase, business) {
  if (business.code === "villa")
    return {
      categories: [],
      items: [],
      rooms: await workspaceItems(supabase, business),
    };
  const [categories, items] = await Promise.all([
    allOfferRecords(supabase, business, "catalog_categories"),
    workspaceItems(supabase, business),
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
      if (field.type === "contents") return [field.name, value ?? []];
      if (field.type === "checkbox") return [field.name, Boolean(value ?? field.defaultValue)];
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
