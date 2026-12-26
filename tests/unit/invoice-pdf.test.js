// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { createInvoicePdf } from "../../src/features/invoices/pdf-document";
import { invoiceModel, minorUnits } from "../../src/features/invoices/document-model";
import { sampleInvoice } from "../fixtures/invoices";

const fonts = Object.fromEntries(
  Object.entries({
    sans: "Invoice-Mulish.ttf",
    serif: "Invoice-Serif.ttf",
    sinhala: "NotoSansSinhala.ttf",
    tamil: "NotoSansTamil.ttf",
  }).map(([key, file]) => [key, readFileSync(`public/fonts/${file}`)]),
);
describe("Invoice documents", () => {
  it("uses exact minor units and rejects inconsistent saved totals", () => {
    expect(minorUnits("175.25")).toBe(17525);
    expect(minorUnits("-4.75")).toBe(-475);
    const invoice = sampleInvoice();
    expect(invoiceModel(invoice, "restaurant").total).toBe(750300);
    expect(() => invoiceModel({ ...invoice, total: "1.00" }, "restaurant")).toThrow(/reconcile/);
  });
  it("creates compact A4 documents with embedded fonts for both businesses", async () => {
    for (const business of ["restaurant", "cosmetics"]) {
      const bytes = await createInvoicePdf(invoiceModel(sampleInvoice(business), business), fonts);
      const saved = await PDFDocument.load(bytes);
      expect(saved.getPageCount()).toBe(1);
      expect(saved.getPage(0).getWidth()).toBeCloseTo(595.28);
      expect(saved.getTitle()).toContain(business === "restaurant" ? "Food Hut" : "Cosmetics");
      expect(bytes.byteLength).toBeLessThan(180000);
    }
  }, 30000);
  it("paginates long item descriptions and embeds Sinhala/Tamil customer text", async () => {
    const invoice = sampleInvoice("cosmetics", 55);
    invoice.snapshot.name = "Sample / සමන් / குமார்";
    invoice.snapshot.lines[2].name = "Long sample product description ".repeat(35);
    const bytes = await createInvoicePdf(invoiceModel(invoice, "cosmetics"), fonts);
    const saved = await PDFDocument.load(bytes);
    expect(saved.getPageCount()).toBeGreaterThan(2);
    expect(saved.getPageCount()).toBeLessThan(12);
  }, 30000);
});
