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
