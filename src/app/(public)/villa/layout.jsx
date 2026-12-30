import { BusinessLayout } from "@/components/public/business-layout";

import "./villa.css";

// Published records change independently of Worker asset deployments.
export const dynamic = "force-dynamic";

export default function Layout({ children }) {
  return <BusinessLayout business="villa">{children}</BusinessLayout>;
}
