import { BusinessWorkspacePage } from "@/components/admin/business-workspace-page";

export const metadata = { title: "Villa workspace" };

export default function VillaAdminPage() {
  return <BusinessWorkspacePage businessCode="villa" />;
}
