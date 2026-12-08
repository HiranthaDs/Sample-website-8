import { publicEnv } from "@/lib/env/public";

const paths = [
  "",
  "/restaurant",
  "/restaurant/menu",
  "/restaurant/offers",
  "/restaurant/packages",
  "/restaurant/events",
  "/restaurant/gallery",
  "/restaurant/about",
  "/restaurant/contact",
  "/villa",
  "/villa/rooms",
  "/villa/booking",
  "/villa/offers",
  "/villa/packages",
  "/villa/events",
  "/villa/gallery",
  "/villa/facilities",
  "/villa/about",
  "/villa/contact",
  "/cosmetics",
  "/cosmetics/products",
  "/cosmetics/offers",
  "/cosmetics/packages",
  "/cosmetics/bundles",
  "/cosmetics/gallery",
  "/cosmetics/about",
  "/cosmetics/contact",
  "/privacy",
  "/terms",
];

export default function sitemap() {
  return paths.map((path) => ({
    url: `${publicEnv.NEXT_PUBLIC_APP_URL}${path}`,
    lastModified: new Date(),
    changeFrequency: path === "" ? "weekly" : "daily",
    priority: path === "" ? 1 : 0.7,
  }));
}
