import { getPublishedCatalog } from "@/lib/data/public";
import { RestaurantCart } from "@/features/restaurant/restaurant-cart";

export const metadata = {
  title: "Your order request | Yellow Girl Food Hut",
  robots: { index: false, follow: false },
};

export default async function RestaurantCartPage() {
  const { items } = await getPublishedCatalog("restaurant", "restaurant_item");
  return (
    <RestaurantCart catalogue={items} siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || ""} />
  );
}
