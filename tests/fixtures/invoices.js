// Non-production examples only. Names, quantities and prices are test fixtures.
export function sampleInvoice(business = "restaurant", count = 3) {
  const lines = Array.from({ length: count }, (_, index) => ({
    id: String(index),
    name: `${business === "restaurant" ? "Sample menu item" : "Sample beauty product"} ${index + 1}`,
    variant: index === 1 ? "Sample variant / standard size" : null,
    sku: `SAMPLE-${index + 1}`,
    quantity: index + 1,
    unit_price: "1250.50",
    discount: "0",
    amount: (((index + 1) * 125050) / 100).toFixed(2),
  }));
  const total = (
    lines.reduce((sum, line) => sum + Math.round(Number(line.amount) * 100), 0) / 100
  ).toFixed(2);
  return {
    number: `SAMPLE-YG-${business === "restaurant" ? "RES" : "COS"}-INV-0001`,
    document_type: "invoice",
    created_at: "2026-12-26T06:00:00Z",
    total,
    snapshot: {
      business_code: business,
      business_name: business === "restaurant" ? "Food Hut" : "Cosmetics",
      reference: `YG-${business === "restaurant" ? "RES" : "COS"}-SAMPLE01`,
      name: "Sample customer — non-production",
      phone: "+94770000000",
      email: "sample@example.test",
      fulfillment: business === "restaurant" ? "collection" : "delivery",
      currency: "LKR",
      subtotal: total,
      line_discount: "0",
      order_discount: "0",
      adjustment: "0",
      lines,
    },
  };
}
