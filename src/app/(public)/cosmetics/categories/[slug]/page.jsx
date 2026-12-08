import { notFound, redirect } from "next/navigation";
import { getPublishedCategories } from "@/lib/data/public";
import { catalogueUrl } from "@/components/public/catalogue-navigation";
export default async function Category({ params, searchParams }) {
  const { slug } = await params;
  const category = (await getPublishedCategories("cosmetics")).find((c) => c.slug === slug);
  if (!category) notFound();
  const query = await searchParams;
  redirect(catalogueUrl("/cosmetics/products", query?.q, category.slug, query?.sort));
}
