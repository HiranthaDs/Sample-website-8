/** Money stays in exact minor units; PDF and HTML consume the same saved document. */
export function minorUnits(value) {
  const text = String(value ?? "0");
  if (!/^-?\d{1,12}(\.\d{1,2})?$/.test(text)) throw new Error("Invalid saved monetary amount.");
  const negative = text.startsWith("-");
  const [whole, fraction = ""] = text.replace("-", "").split(".");
  return (Number(whole) * 100 + Number(fraction.padEnd(2, "0"))) * (negative ? -1 : 1);
}

export function money(minor) {
  return new Intl.NumberFormat("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(minor / 100);
}

export function invoiceModel(invoice, business = "villa") {
  const saved = invoice.snapshot;
  const isStay = business === "villa";
  const total = minorUnits(invoice.total);
  const lines = saved.lines.map((line, index) => ({
    id: line.id || line.reference || String(index),
    name: isStay ? [line.room, line.unit].filter(Boolean).join(" / ") : line.name,
    detail: isStay
      ? `${line.check_in} to ${line.check_out} · ${line.nights} nights · ${line.adults} adults, ${line.children} children`
      : [
          line.variant,
          line.sku && `SKU ${line.sku}`,
          minorUnits(line.discount) > 0 && `Line discount LKR ${money(minorUnits(line.discount))}`,
        ]
          .filter(Boolean)
          .join(" · "),
    quantity: isStay ? 1 : line.quantity,
    rate: minorUnits(isStay ? line.amount : line.unit_price),
    amount: minorUnits(line.amount),
  }));
  const subtotal = isStay
    ? lines.reduce((sum, line) => sum + line.amount, 0)
    : minorUnits(saved.subtotal);
  const discount = isStay ? 0 : minorUnits(saved.line_discount) + minorUnits(saved.order_discount);
  const adjustment = isStay ? 0 : minorUnits(saved.adjustment);
  if (subtotal - discount + adjustment !== total)
    throw new Error("Saved invoice totals do not reconcile.");
  return {
    number: invoice.number,
    business,
    transfer:
      business === "cosmetics" &&
      saved.payment_method === "bank_transfer" &&
      saved.payment_status !== "paid",
    businessLabel: { restaurant: "Food Hut", cosmetics: "Cosmetics", villa: "Villa" }[business],
    title: invoice.document_type === "proforma" ? "Pro forma invoice" : "Invoice",
    isEstimate: invoice.document_type === "proforma",
    date: new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      timeZone: "Asia/Colombo",
    }).format(new Date(invoice.created_at)),
    reference: saved.reference || saved.lines[0]?.reference,
    seller: saved.seller || { name: saved.business_name },
    customer: [saved.name, saved.phone, saved.phone2, saved.email].filter(Boolean),
    fulfillment: isStay ? "Accommodation" : (saved.fulfillment || "Order").replaceAll("_", " "),
    deliveryAddress: saved.delivery_address,
    lines,
    subtotal,
    discount,
    adjustment,
    total,
    notice:
      business === "cosmetics" && saved.payment_status
        ? "Payment status: " +
          { paid: "Fully paid", cod: "Cash on Delivery", pending: "Pending payment" }[
            saved.payment_status
          ]
        : invoice.document_type === "proforma"
          ? "An estimate for your request. Final details and amount are subject to confirmation."
          : "Issued for the agreed order amount. This invoice does not confirm payment.",
  };
}
