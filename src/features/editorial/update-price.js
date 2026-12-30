"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireBusinessAccess } from "@/lib/auth/require-admin";
import { editorialPermissions } from "./admin-data";
import { getEditorConfig } from "./config";
export async function removeDish(id, revision, business = "restaurant") {
  const sections = { restaurant: "menu", villa: "rooms", cosmetics: "products" };
  if (!Object.hasOwn(sections, business)) return { error: "Invalid business" };
  if (!z.uuid().safeParse(id).success || !Number.isSafeInteger(revision))
    return { error: "Invalid item." };
  const a = await requireBusinessAccess(business);
  const access = await editorialPermissions(
    a,
    a.business.id,
    getEditorConfig(business, sections[business]),
  );
  if (!access.write) return { error: "Menu editing access required." };
  let query = a.supabase
    .from(getEditorConfig(business, sections[business]).table)
    .update({ publication_status: "archived", updated_by: a.userId, revision: revision + 1 })
    .eq("business_id", a.business.id)
    .neq("publication_status", "archived")
    .eq("id", id)
    .eq("revision", revision);
  if (business !== "villa")
    query = query.eq(
      "item_type",
      business === "restaurant" ? "restaurant_item" : "cosmetics_product",
    );
  if (!access.publish) query = query.neq("publication_status", "published");
  const { data, error } = await query.select("id").maybeSingle();
  if (error || !data)
    return { error: "The item could not be removed. Refresh and check permissions." };
  revalidatePath("/" + business, "layout");
  return { ok: true };
}

export async function updateRegularPrice(businessCode, id, revision, input) {
  const sections = { restaurant: "menu", cosmetics: "products", villa: "rooms" };
  if (
    !Object.hasOwn(sections, businessCode) ||
    !z.uuid().safeParse(id).success ||
    !Number.isSafeInteger(revision) ||
    typeof input !== "string" ||
    !/^\d{1,10}(\.\d{1,2})?$/.test(input)
  )
    return { error: "Enter a valid LKR price." };
  const admin = await requireBusinessAccess(businessCode);
  const config = getEditorConfig(businessCode, sections[businessCode]);
  const access = await editorialPermissions(admin, admin.business.id, config);
  if (!access.write) return { error: "Catalogue editing permission is required." };
  const field = businessCode === "villa" ? "regular_nightly_rate" : "regular_price";
  let query = admin.supabase
    .from(config.table)
    .update({ [field]: input, revision: revision + 1, updated_by: admin.userId })
    .eq("business_id", admin.business.id)
    .eq("id", id)
    .eq("revision", revision)
    .neq("publication_status", "archived");
  if (!access.publish) query = query.neq("publication_status", "published");
  const { data, error } = await query.select("revision").maybeSingle();
  if (error || !data)
    return {
      error:
        error?.code === "23514"
          ? "Check the current promotional price before lowering the regular price."
          : "Price could not be updated. Check permissions and refresh the item.",
    };
  revalidatePath("/" + businessCode, "layout");
  return { revision: data.revision, price: Number(input) };
}
