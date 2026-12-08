import { notFound } from "next/navigation";

import { CatalogueDetail } from "@/components/public/catalogue-detail";
import { getCatalogItem } from "@/lib/data/public";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const result = await getCatalogItem("restaurant", "restaurant_item", slug);
  if (!result) return {};
  return {
    title: result.item.name,
    description: result.item.short_description,
    alternates: { canonical: "/restaurant/menu/" + slug },
  };
}

export default async function Page({ params, searchParams }) {
  const { slug } = await params;
  const result = await getCatalogItem("restaurant", "restaurant_item", slug);
  if (!result) notFound();
  return (
    <CatalogueDetail
      business="restaurant"
      item={result.item}
      variants={result.variants}
      query={await searchParams}
    />
  );
}
