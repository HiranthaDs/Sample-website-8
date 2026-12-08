import { BusinessWorkspacePage } from "@/components/admin/business-workspace-page";

export const metadata = { title: "Food Hut workspace" };

export default function RestaurantAdminPage() {
  return <BusinessWorkspacePage businessCode="restaurant" />;
}
