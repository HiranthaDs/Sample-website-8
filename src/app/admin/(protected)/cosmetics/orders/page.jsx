import { requireBusinessAccess } from "@/lib/auth/require-admin";
import { CosmeticsOrders } from "@/features/cosmetics/admin-orders";
export default async function Page() {
  const admin = await requireBusinessAccess("cosmetics");
  const { data, error } = await admin.supabase
    .from("orders")
    .select(
      "id,reference,customer_name_snapshot,customer_phone_snapshot,customer_email_snapshot,secondary_phone,delivery_address,special_instructions,payment_method,payment_status,estimated_total,order_items(id,item_name_snapshot,variant_name_snapshot,quantity,line_total)",
    )
    .eq("business_id", admin.business.id)
    .eq("order_type", "cosmetics")
    .order("created_at", { ascending: false })
    .limit(100);
  return <CosmeticsOrders orders={data || []} error={Boolean(error)} />;
}
