import { BusinessHome } from "@/components/public/business-home";

export const metadata = {
  title: "Cosmetics",
  description: "Discover Yellow Girl Cosmetics products, offers and bundles.",
  alternates: { canonical: "/cosmetics" },
};

export default function Page() {
  return <BusinessHome business="cosmetics" />;
}
