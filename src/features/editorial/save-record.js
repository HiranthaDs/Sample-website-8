import "server-only";

import { draftBucket, editorialPageKey, maxImageBytes, publicBucket } from "./config";
import {
  editorCategories,
  editorQuery,
  isMissingEditorColumns,
  recordImages,
  supportsEditorImages,
} from "./admin-data";
import { jpegDimensions, webpDimensions } from "./image-format";
import { offerValueColumn, validateFields, writePayload } from "./validation";

class EditorProblem extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

async function boundedForm(request, config) {
  const maxEditorBodyBytes = config.maxImages * maxImageBytes + 130_000;
  const type = request.headers.get("content-type");
  if (!type?.startsWith("multipart/form-data;"))
    throw new EditorProblem("Send a multipart form.", 415);
  if (!request.body || Number(request.headers.get("content-length")) > maxEditorBodyBytes) {
    throw new EditorProblem("The editor submission is too large.", 413);
  }

  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxEditorBodyBytes) {
        await reader.cancel();
        throw new EditorProblem("The editor submission is too large.", 413);
      }
      chunks.push(value);
    }
    return await new Response(new Blob(chunks), { headers: { "content-type": type } }).formData();
  } catch (error) {
    if (error instanceof EditorProblem) throw error;
    throw new EditorProblem("The editor submission could not be read.");
  } finally {
    reader.releaseLock();
  }
}

async function requestedImages(form, input, existing, config) {
  if (input.images.length > config.maxImages) {
    throw new EditorProblem("This record allows up to " + config.maxImages + " images.");
  }
  const seen = new Set();
  const images = [];
  for (const [position, { previous, alt }] of input.images.entries()) {
    if (previous !== null) {
      if (!existing[previous] || seen.has(previous))
        throw new EditorProblem("Reload and choose the saved images again.");
      seen.add(previous);
      images.push({ ...existing[previous], alt });
      continue;
    }
    const file = form.get("image-" + position);
    if (
      !file ||
      typeof file === "string" ||
      !["image/webp", "image/jpeg"].includes(file.type) ||
      file.size > maxImageBytes
    ) {
      throw new EditorProblem("Choose a compressed WebP or JPEG image under 220 KB.");
    }
    const buffer = await file.arrayBuffer();
    const dimensions = file.type === "image/webp" ? webpDimensions(buffer) : jpegDimensions(buffer);
    if (!dimensions || Math.max(dimensions.width, dimensions.height) > config.imageWidth) {
      throw new EditorProblem("The compressed image has an invalid format or size.");
    }
    images.push({ ...dimensions, bytes: file.size, alt, file });
  }
  return images;
}

function slugFor(title, id) {
  const slug = title
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 68)
    .replace(/-$/, "");
  return (slug || "entry") + "-" + id.slice(0, 8);
}

function makeRecord(input, values, config, current, userId, business, images) {
  const published = input.action === "publish";
  const status = published
    ? "published"
    : current?.publication_status === "unpublished"
      ? "unpublished"
      : "draft";
  const revision = (current?.revision ?? 0) + 1;
  const row = { publication_status: status, revision };

  if (input.action === "unpublish") return { ...row, publication_status: "unpublished" };
  if (config.siteKind) {
    const content = { ...values, kind: config.siteKind, images };
    return {
      ...row,
      page_key: editorialPageKey,
      section_key:
        current?.section_key ??
        (config.single ? "editor-" + config.siteKind : "editor-" + input.id),
      section_type:
        { hero: "hero", about: "rich_text", gallery: "gallery" }[config.siteKind] ?? "feature_grid",
      draft_content: content,
      updated_by: userId,
      publication_status: published ? "published" : (current?.publication_status ?? "draft"),
      ...(published && {
        published_content: content,
        published_at: new Date().toISOString(),
        published_revision: revision,
        display_order: values.display_order ?? 0,
      }),
    };
  }

  Object.assign(row, values);
  // Keep plain details writable during a staggered database rollout.
  if (images.length || current?.editorial_images?.length) row.editorial_images = images;
  if (config.table === "villa_room_types" && row.amenities == null && current?.amenities == null)
    delete row.amenities;
  if (config.table === "business_locations") return { ...row, is_primary: true };

  row.slug = current?.slug ?? slugFor(values.name ?? values.title, input.id);
  row.updated_by = userId;
  if (!current) row.created_by = userId;

  if (config.table === "catalog_items") {
    row.item_type = business.code === "restaurant" ? "restaurant_item" : "cosmetics_product";
    row.details = { ...current?.details };
    for (const field of config.fields.filter((item) => item.detail)) {
      row.details[field.name] = row[field.name];
      delete row[field.name];
    }
  }
  if (config.table === "offers") {
    for (const column of ["discount_percentage", "discount_amount", "fixed_price"])
      row[column] = null;
    row[offerValueColumn(values.offer_type)] = values.offer_value;
    delete row.offer_value;
  }
  if (published && ["catalog_items", "villa_room_types"].includes(config.table))
    row.published_at = new Date().toISOString();
  return row;
}

async function validateOfferTarget(supabase, business, targetType, targetId) {
  if (targetType === "all") return;
  const table =
    targetType === "category"
      ? "catalog_categories"
      : targetType === "catalog_item"
        ? "catalog_items"
        : "villa_room_types";
  const { data, error } = await supabase
    .from(table)
    .select("id")
    .eq("business_id", business.id)
    .eq("id", targetId)
    .neq("publication_status", "archived")
    .maybeSingle();
  if (error || !data) throw new EditorProblem("Choose an existing target for this offer.");
}

async function persistOfferTarget(supabase, businessId, offerId, targetType, targetId) {
  const { error: deleteError } = await supabase
    .from("offer_targets")
    .delete()
    .eq("business_id", businessId)
    .eq("offer_id", offerId);
  if (deleteError) throw new EditorProblem("The offer target could not be updated.", 502);

  const target = {
    business_id: businessId,
    offer_id: offerId,
    target_type: targetType,
    category_id: targetType === "category" ? targetId : null,
    catalog_item_id: targetType === "catalog_item" ? targetId : null,
    room_type_id: targetType === "room_type" ? targetId : null,
  };
  const { error: insertError } = await supabase.from("offer_targets").insert(target);
  if (insertError) throw new EditorProblem("The offer target could not be saved.", 502);
}

async function persistImages(supabase, businessId, images, publishing, created) {
  const stored = [];
  for (const { file, ...image } of images) {
    if (!file && (!publishing || image.bucket === publicBucket)) {
      stored.push(image);
      continue;
    }

    const bucket = publishing ? publicBucket : draftBucket;
    const extension = file
      ? file.type === "image/jpeg"
        ? "jpg"
        : "webp"
      : image.path.split(".").at(-1);
    const path = businessId + "/" + crypto.randomUUID() + "/1/main." + extension;
    const destination = supabase.storage.from(bucket);
    const result = file
      ? await destination.upload(path, file, {
          contentType: file.type,
          cacheControl: publishing ? "31536000" : "60",
        })
      : await supabase.storage
          .from(draftBucket)
          .copy(image.path, path, { destinationBucket: publicBucket });
    if (result.error) throw new EditorProblem("An image could not be saved. Try again.", 502);
    created.push({ bucket, path });
    stored.push({ ...image, bucket, path });
  }
  return stored;
}

/** Validates every field and derivative before storage and uses a conditional revision for updates. */
export async function saveEditorRecord(request, admin, business, config, access) {
  const { supabase, userId } = admin;
  const created = [];
  let writeInFlight = false;
  try {
    const form = await boundedForm(request, config);
    const raw = form.get("record");
    if (typeof raw !== "string" || raw.length > 65_000)
      throw new EditorProblem("The record is invalid.");
    let json;
    try {
      json = JSON.parse(raw);
    } catch {
      throw new EditorProblem("The record is invalid.");
    }
    const parsed = writePayload.safeParse(json);
    if (!parsed.success) throw new EditorProblem("Check the record and image descriptions.");
    const input = parsed.data;
    if (input.action !== "draft" && !access.publish)
      throw new EditorProblem("Publishing permission is required.", 403);

    const lookup = await editorQuery(supabase, business, config).eq("id", input.id).maybeSingle();
    if (lookup.error) throw new EditorProblem("The saved record could not be checked.", 502);
    const current = lookup.data;
    if (
      (current?.revision ?? null) !== input.revision ||
      current?.publication_status === "archived"
    ) {
      throw new EditorProblem("This record changed. Reload the editor before saving again.", 409);
    }
    if (
      (!current && input.action === "unpublish") ||
      (!config.siteKind && current?.publication_status === "published" && input.action === "draft")
    ) {
      throw new EditorProblem("Choose an available publication action.", 409);
    }

    let values = {};
    let offerTarget = null;
    let images = [];
    if (input.action !== "unpublish") {
      const categories =
        config.table === "catalog_items" ? await editorCategories(supabase, business) : [];
      const validated = validateFields(
        config,
        input.fields,
        categories
          .filter(
            ({ publication_status, id }) =>
              input.action !== "publish" ||
              publication_status === "published" ||
              id === current?.category_id,
          )
          .map(({ id }) => id),
      );
      if (validated.error) throw new EditorProblem(validated.error);
      values = validated.values;
      if (["bundles", "packages"].includes(config.siteKind)) {
        const ids = (values.contents ?? []).map((line) => line.id);
        // Existing text-only packages can still be maintained.
        if (!ids.length && (!current || current.draft_content?.contents?.length || !values.terms))
          throw new EditorProblem("Choose at least one included item or room.");
        if (ids.length) {
          const table = business.code === "villa" ? "villa_room_types" : "catalog_items";
          let included = supabase
            .from(table)
            .select("id")
            .eq("business_id", business.id)
            .in("id", ids)
            .neq("publication_status", "archived");
          if (input.action === "publish") included = included.eq("publication_status", "published");
          const { data, error } = await included;
          if (error || data.length !== ids.length)
            throw new EditorProblem(
              "Check the included records. Every item must belong to this business and be published before the package goes live.",
            );
        }
      }
      if (config.table === "offers") {
        await validateOfferTarget(supabase, business, values.target_type, values.target_id);
        offerTarget = { type: values.target_type, id: values.target_id };
        delete values.target_type;
        delete values.target_id;
      }
      images = await requestedImages(form, input, recordImages(current, config), config);
      if (
        images.some(
          (image) => image.file || (input.action === "publish" && image.bucket === draftBucket),
        ) &&
        !access.media
      ) {
        throw new EditorProblem("Media permission is required to save these images.", 403);
      }
      if (
        (images.length || values.amenities) &&
        !(await supportsEditorImages(supabase, business, config))
      ) {
        throw new EditorProblem(
          "Image uploads and room amenities need the database update. You can save the other details now.",
          503,
        );
      }
    }

    const stored = await persistImages(
      supabase,
      business.id,
      images,
      input.action === "publish",
      created,
    );
    const record = makeRecord(input, values, config, current, userId, business, stored);
    const table = supabase.from(config.table);
    const query = current
      ? table
          .update(record)
          .eq("business_id", business.id)
          .eq("id", input.id)
          .eq("revision", input.revision)
      : table.insert({ ...record, id: input.id, business_id: business.id });
    writeInFlight = true;
    const { data, error } = await query.select("id, revision, publication_status").maybeSingle();
    if (isMissingEditorColumns(error)) {
      writeInFlight = false;
      throw new EditorProblem(
        "This change needs the database update. Your record was not saved.",
        503,
      );
    }
    if (error?.code && /^[0-9A-Z]{5}$/.test(error.code)) writeInFlight = false;
    if (error?.code === "23505")
      throw new EditorProblem(
        "Another record already uses this name or slot. Reload to continue.",
        409,
      );
    if (error?.code === "42501")
      throw new EditorProblem("You no longer have permission to save this record.", 403);
    if (error?.code === "23514" && config.siteKind === "hero" && images.length > 1)
      throw new EditorProblem(
        "The database rejected this slideshow. Check the storefront media migration for three hero images, or save with one image. Your edits are still here.",
        422,
      );
    if (error?.code === "23514")
      throw new EditorProblem(
        "The database rejected a record constraint. Check the media limits, prices and publication settings. Your edits are still here.",
        422,
      );
    if (error) {
      console.error("Editorial record save failed", {
        table: config.table,
        action: input.action,
        code: error.code,
      });
      throw new EditorProblem(
        "The record could not be saved. Reload to check its status before retrying.",
        502,
      );
    }
    if (!data) {
      writeInFlight = false;
      throw new EditorProblem("This record changed. Reload the editor before saving again.", 409);
    }
    if (config.table === "offers" && offerTarget) {
      await persistOfferTarget(supabase, business.id, data.id, offerTarget.type, offerTarget.id);
    }
    return { data };
  } catch (error) {
    // Delete only newly created objects after a definitive failure. A lost write
    // response can leave a committed record whose images must still resolve.
    if (!writeInFlight) {
      await Promise.allSettled(
        [draftBucket, publicBucket].map(async (bucket) => {
          const paths = created.filter((item) => item.bucket === bucket).map((item) => item.path);
          if (paths.length) await supabase.storage.from(bucket).remove(paths);
        }),
      );
    }
    if (error instanceof EditorProblem) return { error: error.message, status: error.status };
    return {
      error: "The editor is temporarily unavailable. Reload before trying again.",
      status: 502,
    };
  }
}
