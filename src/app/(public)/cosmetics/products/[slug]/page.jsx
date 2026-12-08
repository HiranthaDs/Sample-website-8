import { notFound } from "next/navigation";

import { CatalogueDetail } from "@/components/public/catalogue-detail";
import { getCatalogItem } from "@/lib/data/public";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const result = await getCatalogItem("cosmetics", "cosmetics_product", slug);
  if (!result) return {};
  return {
    title: result.item.name,
    description: result.item.short_description,
    alternates: { canonical: "/cosmetics/products/" + slug },
  };
}

export default async function Page({ params, searchParams }) {
  const { slug } = await params;
  const result = await getCatalogItem("cosmetics", "cosmetics_product", slug);
  if (!result) notFound();
  return (
    <CatalogueDetail
      business="cosmetics"
      item={result.item}
      variants={result.variants}
      query={await searchParams}
    />
  );
}
