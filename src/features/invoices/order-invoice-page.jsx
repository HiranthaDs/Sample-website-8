import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireBusinessAccess } from "@/lib/auth/require-admin";
import { editorialPermissions } from "@/features/editorial/admin-data";
import { BrandedInvoice } from "./invoice-document";
import { PdfControls } from "./pdf-controls";
import { OrderInvoiceActions } from "./order-invoice-actions";

export async function OrderInvoicePage({ businessCode, query }) {
  if (!["restaurant", "cosmetics"].includes(businessCode)) notFound();
  const admin = await requireBusinessAccess(businessCode);
  const id = z.uuid().safeParse(query.order).data;
  if (!id) return <p role="alert">Choose a saved order from this business.</p>;
  const [order, invoice, access] = await Promise.all([
    admin.supabase
      .from("orders")
      .select(
        businessCode === "cosmetics"
          ? "id, reference, customer_name_snapshot, final_agreed_total, status, payment_status, payment_method, secondary_phone"
          : "id, reference, customer_name_snapshot, final_agreed_total, status",
      )
      .eq("business_id", admin.business.id)
      .eq("order_type", businessCode)
      .eq("id", id)
      .maybeSingle(),
    admin.supabase
      .from("order_invoices")
      .select("number, document_type, snapshot, total, created_at")
      .eq("business_id", admin.business.id)
      .eq("order_id", id)
      .order("document_type")
      .limit(1)
      .maybeSingle(),
    editorialPermissions(admin, admin.business.id, { permission: "orders" }),
  ]);
  if (order.error || !order.data) return <p role="alert">Order unavailable or access denied.</p>;
  if (businessCode === "cosmetics" && invoice.data)
    invoice.data = {
      ...invoice.data,
      snapshot: {
        ...invoice.data.snapshot,
        payment_status: order.data.payment_status,
        payment_method: order.data.payment_method,
        phone2: order.data.secondary_phone,
      },
    };
  return (
    <div>
      <div className="invoice-actions">
        <Link className="reception-button" href={`/admin/${businessCode}/orders`}>
          Back to orders
        </Link>
        {invoice.data && <PdfControls invoice={invoice.data} business={businessCode} />}
      </div>
      {invoice.error ? (
        <p role="alert">
          Invoice records could not be loaded. Check your permissions and the required database
          update.
        </p>
      ) : (
        <>
          <OrderInvoiceActions
            business={businessCode}
            order={order.data}
            canIssue={access.write && !["cancelled", "rejected"].includes(order.data.status)}
            invoice={invoice.data}
          />
          {invoice.data ? (
            <BrandedInvoice invoice={invoice.data} business={businessCode} />
          ) : (
            <div className="mt-6">
              <h1 className="text-3xl font-bold">Order invoice</h1>
              <p>
                {order.data.reference} · {order.data.customer_name_snapshot}
              </p>
              <p>Generate the saved document to preview, download or print it.</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
