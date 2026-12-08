import { BusinessLayout } from "@/components/public/business-layout";
import "@/features/restaurant/restaurant.css";

// Published records change independently of Worker asset deployments.
export const dynamic = "force-dynamic";

export default function Layout({ children }) {
  return <BusinessLayout business="restaurant">{children}</BusinessLayout>;
}
