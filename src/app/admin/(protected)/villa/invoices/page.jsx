import { z } from "zod";
import { requireBusinessAccess } from "@/lib/auth/require-admin";
import { InvoiceDocument } from "@/features/villa/invoice-document";
import { PdfControls } from "@/features/invoices/pdf-controls";
import { InvoiceActions } from "@/features/villa/invoice-actions";

export default async function VillaInvoicePage({ searchParams }) {
  const { supabase, business } = await requireBusinessAccess("villa");
  const inquiry = z.uuid().safeParse((await searchParams).inquiry).data;
  if (!inquiry) return <p role="alert">Choose a booking from the Villa calendar.</p>;
  const [invoice, bookings] = await Promise.all([
    supabase
      .from("villa_invoices")
      .select("number, document_type, snapshot, total, created_at")
      .eq("business_id", business.id)
      .eq("inquiry_id", inquiry)
      .order("document_type", { ascending: true })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("villa_bookings")
      .select("id, reference, customer_name_snapshot, final_agreed_total")
      .eq("business_id", business.id)
      .eq("inquiry_id", inquiry),
  ]);
  if (bookings.error || !bookings.data?.length)
    return <p role="alert">Booking unavailable or access denied.</p>;
  if (invoice.error)
    return (
      <div>
        <InvoiceActions inquiry={inquiry} issued={false} />
        <p role="alert">
          Invoice data could not be loaded. The invoice database update and booking read permission
          are required.
        </p>
      </div>
    );
  const saved = invoice.data;
  if (!saved)
    return (
      <div>
        <h1 className="text-3xl font-bold">Booking invoice</h1>
        <p>
          {bookings.data[0].customer_name_snapshot} · {bookings.data.length} room(s)
        </p>
        <p>
          Generate a saved document from the booking amounts. Stays without a final agreed amount
          produce a pro forma estimate.
        </p>
        <InvoiceActions inquiry={inquiry} issued={false} />
      </div>
    );
  return (
    <div>
      <InvoiceActions
        inquiry={inquiry}
        issued
        canFinalize={
          saved.document_type === "proforma" &&
          bookings.data.every((booking) => booking.final_agreed_total != null)
        }
      />
      <div className="invoice-actions">
        <PdfControls invoice={saved} business="villa" />
      </div>
      <InvoiceDocument invoice={saved} />
    </div>
  );
}
