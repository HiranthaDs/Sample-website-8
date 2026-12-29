import { getPublishedCatalog } from "@/lib/data/public";
import { CosmeticsBasket } from "@/features/cosmetics/basket";
export default async function Page({ searchParams }) {
  const { items } = await getPublishedCatalog("cosmetics", "cosmetics_product");
  const query = await searchParams;
  const item = items.find((entry) => entry.id === query?.buy);
  const variant = item?.variants?.find((entry) => entry.id === query?.variant);
  const available =
    item?.availability_status === "available" &&
    (!item.variants?.length ||
      (variant?.availability_status === "available" &&
        (!variant.stock_tracking_enabled || variant.stock_quantity > 0)));
  const directItem = available ? { item_id: item.id, variant_id: variant?.id || "" } : null;
  return (
    <CosmeticsBasket
      items={items}
      directItem={directItem}
      siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
    />
  );
}
