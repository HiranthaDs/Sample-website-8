import { getPublishedCatalog, getPublishedRooms } from "@/lib/data/public";
import { businessThemes } from "./business-config";
import { CatalogCard } from "./catalog-card";
import { RecommendationRail } from "./recommendation-rail";

export async function Recommendations({ business, item }) {
  const villa = business === "villa";
  const records = villa
    ? (await getPublishedRooms(false, item.id)).rooms
    : (
        await getPublishedCatalog(
          business,
          business === "cosmetics" ? "cosmetics_product" : "restaurant_item",
          false,
          item.id,
        )
      ).items;
  if (!records.length) return null;
  const sorted = records.toSorted(
    (a, b) =>
      Number(!!item.category_id && b.category_id === item.category_id) -
      Number(!!item.category_id && a.category_id === item.category_id),
  );
  return (
    <RecommendationRail
      autoplay={business === "cosmetics"}
      title={villa ? "Other rooms you may like" : "You may also like"}
    >
      {sorted.map((row) => (
        <CatalogCard
          key={row.id}
          item={row}
          tone={business}
          href={businessThemes[business].primary[1] + "/" + row.slug}
        />
      ))}
    </RecommendationRail>
  );
}
