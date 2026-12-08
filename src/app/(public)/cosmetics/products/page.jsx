import { CatalogueList } from "@/components/public/catalogue-list";
export const metadata = {
  title: "Cosmetics Products",
  alternates: { canonical: "/cosmetics/products" },
};

export default async function Page({ searchParams }) {
  const query = await searchParams;
  return (
    <CatalogueList
      business="cosmetics"
      categorySlug={query?.category}
      searchQuery={query?.q}
      sortBy={query?.sort}
    />
  );
}
