import { BusinessHome } from "@/components/public/business-home";

export const metadata = {
  title: "Food Hut",
  description: "Browse the Yellow Girl Food Hut menu, offers, packages and events.",
  alternates: { canonical: "/restaurant" },
};

export default function Page() {
  return <BusinessHome business="restaurant" />;
}
