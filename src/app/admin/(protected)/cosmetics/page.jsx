import { BusinessWorkspacePage } from "@/components/admin/business-workspace-page";

export const metadata = { title: "Cosmetics workspace" };

export default function CosmeticsAdminPage() {
  return <BusinessWorkspacePage businessCode="cosmetics" />;
}
