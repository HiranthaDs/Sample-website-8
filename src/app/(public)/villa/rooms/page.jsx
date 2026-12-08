import { CatalogueList } from "@/components/public/catalogue-list";
export const metadata = { title: "Villa Rooms", alternates: { canonical: "/villa/rooms" } };

export default async function Page({ searchParams }) {
  const query = await searchParams;
  return <CatalogueList business="villa" categorySlug={query?.category} />;
}
