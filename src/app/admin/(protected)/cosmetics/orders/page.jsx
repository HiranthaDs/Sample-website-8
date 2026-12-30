import { requireBusinessAccess } from "@/lib/auth/require-admin";
import { CosmeticsOrders } from "@/features/cosmetics/admin-orders";
export default async function Page() {
  const admin = await requireBusinessAccess("cosmetics");
  const query = () =>
    admin.supabase
      .from("orders")
      .select(
        "id,reference,customer_name_snapshot,customer_phone_snapshot,customer_email_snapshot,secondary_phone,delivery_address,special_instructions,payment_method,payment_status,estimated_total,order_items(id,item_name_snapshot,variant_name_snapshot,quantity,line_total)",
      )
      .eq("business_id", admin.business.id)
      .eq("order_type", "cosmetics")
      .order("created_at", { ascending: false })
      .limit(100);
  let { data, error } = await query().is("removed_from_list_by", null);
  const legacySchema = error?.code === "42703" && error.message.includes("removed_from_list_by");
  if (legacySchema) {
    ({ data, error } = await query());
  }

  return (
    <CosmeticsOrders
      canDelete={
        !error &&
        !legacySchema &&
        (admin.isSuperAdmin ||
          admin.memberships.some(
            (m) => m.business_id === admin.business.id && m.roles?.code === "business_admin",
          ))
      }
      orders={data || []}
      error={Boolean(error)}
    />
  );
}
