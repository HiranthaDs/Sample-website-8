import { BusinessHome } from "@/components/public/business-home";

export const metadata = {
  title: "Villa",
  description: "Explore Yellow Girl Villa rooms, facilities and stay packages.",
  alternates: { canonical: "/villa" },
};

export default function Page() {
  return <BusinessHome business="villa" />;
}
