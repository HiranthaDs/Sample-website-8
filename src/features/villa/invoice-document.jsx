import { BrandedInvoice } from "@/features/invoices/invoice-document";

export function InvoiceDocument({ invoice }) {
  return <BrandedInvoice invoice={invoice} business="villa" />;
}
