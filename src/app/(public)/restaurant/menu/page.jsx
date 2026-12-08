import { CatalogueList } from "@/components/public/catalogue-list";
export const metadata = { title: "Food Hut Menu", alternates: { canonical: "/restaurant/menu" } };

export default async function Page({ searchParams }) {
  const query = await searchParams;
  return (
    <CatalogueList business="restaurant" categorySlug={query?.category} searchQuery={query?.q} />
  );
}
