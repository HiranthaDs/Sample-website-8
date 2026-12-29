import { BusinessLayout } from "@/components/public/business-layout";

import "./storefront.css";
import "flag-icons/css/flag-icons.min.css";

// Published records change independently of Worker asset deployments.
export const dynamic = "force-dynamic";

export default function Layout({ children }) {
  return <BusinessLayout business="cosmetics">{children}</BusinessLayout>;
}
