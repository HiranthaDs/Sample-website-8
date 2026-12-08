/** Serialize only the list controls a visitor can actually set. */
export function catalogueUrl(path, query, category, sort) {
  const params = new URLSearchParams();
  if (typeof query === "string" && query.trim()) params.set("q", query.trim().slice(0, 80));
  if (typeof category === "string" && /^[a-z0-9-]{1,120}$/.test(category))
    params.set("category", category);
  if (["price-low", "price-high", "name"].includes(sort)) params.set("sort", sort);
  return params.size ? path + "?" + params : path;
}
