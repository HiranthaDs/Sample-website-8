import "regenerator-runtime/runtime.js";
import { money } from "./document-model.js";

/** A4 vector document. Measures embedded fonts and paginates rows without rasterising text. */
export async function createInvoicePdf(model, fontData) {
  const [{ PDFDocument, rgb }, fontkit] = await Promise.all([
    import("pdf-lib"),
    import("@pdf-lib/fontkit"),
  ]);
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit.default);
  doc.setTitle(`${model.businessLabel} ${model.title} - ${model.number}`);
  doc.setAuthor("Yellow Girl");
  doc.setSubject(model.reference);
  const sans = await doc.embedFont(fontData.sans, { subset: true });
  const serif = await doc.embedFont(fontData.serif, { subset: true });
  const fallback = await Promise.all(
    [fontData.sinhala, fontData.tamil]
      .filter(Boolean)
      .map((bytes) => doc.embedFont(bytes, { subset: true })),
  );
  const sets = new Map(
    [sans, serif, ...fallback].map((font) => [font, new Set(font.getCharacterSet())]),
  );
  const ink = rgb(0.145, 0.133, 0.118),
    muted = rgb(0.42, 0.4, 0.38),
    rule = rgb(0.86, 0.84, 0.81);
  const accent =
    model.business === "cosmetics"
      ? rgb(0.357, 0.141, 0.788)
      : model.business === "restaurant"
        ? rgb(0.48, 0.22, 0.16)
        : rgb(0.45, 0.32, 0.24);
  const width = 595.28,
    height = 841.89,
    margin = 46,
    end = width - margin,
    bottom = 744;
  let page, y;
  const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  function runs(value, preferred = sans) {
    const result = [];
    for (const { segment } of segmenter.segment(
      String(value).replace(/[\u0000-\u0008\u000b-\u001f]/g, ""),
    )) {
      const points = [...segment]
        .map((char) => char.codePointAt(0))
        .filter((point) => ![0x200c, 0x200d].includes(point));
      const font = [preferred, ...fallback, sans].find((candidate) =>
        points.every((point) => sets.get(candidate).has(point)),
      );
      if (!font)
        throw new Error(
          "A character in this invoice is not supported by the PDF fonts. Use Print to save it with your device fonts.",
        );
      const last = result.at(-1);
      if (last?.font === font) last.text += segment;
      else result.push({ text: segment, font });
    }
    return result;
  }
  const measure = (value, size, font = sans) =>
    runs(value, font).reduce((sum, run) => sum + run.font.widthOfTextAtSize(run.text, size), 0);
  function text(value, x, top, size = 10, color = ink, font = sans, right = false) {
    let cursor = right ? x - measure(value, size, font) : x;
    for (const run of runs(value, font)) {
      page.drawText(run.text, { x: cursor, y: height - top - size, size, color, font: run.font });
      cursor += run.font.widthOfTextAtSize(run.text, size);
    }
  }
  function wrap(value, maxWidth, size = 10, font = sans) {
    const output = [];
    for (const paragraph of String(value || "").split(/\r?\n/)) {
      let current = "";
      for (const word of paragraph.split(/\s+/)) {
        if (!word) continue;
        const joined = current ? `${current} ${word}` : word;
        if (measure(joined, size, font) <= maxWidth) {
          current = joined;
          continue;
        }
        if (current) {
          output.push(current);
          current = "";
        }
        for (const { segment } of segmenter.segment(word)) {
          if (current && measure(current + segment, size, font) > maxWidth) {
            output.push(current);
            current = "";
          }
          current += segment;
        }
      }
      if (current) output.push(current);
    }
    return output;
  }
  function line(top, color = rule, thickness = 0.6) {
    page.drawLine({
      start: { x: margin, y: height - top },
      end: { x: end, y: height - top },
      color,
      thickness,
    });
  }
  function tableHead() {
    text("DESCRIPTION", margin, y, 8, muted);
    text("QTY", 320, y, 8, muted, sans, true);
    text(model.business === "villa" ? "STAY AMOUNT" : "UNIT PRICE", 430, y, 8, muted, sans, true);
    text("AMOUNT", end, y, 8, muted, sans, true);
    line(y + 19, muted);
    y += 30;
  }
  function nextPage(showTable = true) {
    page = doc.addPage([width, height]);
    text("Yellow Girl", margin, 36, 24, ink, serif);
    text(`${model.businessLabel.toUpperCase()} / CONTINUED`, end, 42, 8, accent, sans, true);
    text(model.number, margin, 75, 8, muted);
    line(95, accent, 1.2);
    y = 115;
    if (showTable) tableHead();
  }
  page = doc.addPage([width, height]);
  text("Yellow Girl", margin, 43, 37, ink, serif);
  text(model.businessLabel.toUpperCase(), margin, 91, 8, accent);
  text(model.isEstimate ? "ESTIMATE" : "BILLING DOCUMENT", end, 48, 8, accent, sans, true);
  text(model.title, end, 67, 30, ink, serif, true);
  text(model.number, end, 114, 8, muted, sans, true);
  let sellerY = 119;
  for (const part of [
    model.seller.name !== model.businessLabel && model.seller.name,
    model.seller.address,
    model.seller.phone,
    model.seller.email,
  ].filter(Boolean)) {
    for (const row of wrap(part, 218, 8)) {
      text(row, margin, sellerY, 8, muted);
      sellerY += 12;
    }
  }
  y = Math.max(158, sellerY + 18);
  line(y, accent, 1.5);
  y += 24;
  text("BILL TO", margin, y, 8, accent);
  const info = [
    ["Issue date", model.date],
    [model.business === "villa" ? "Stay reference" : "Order reference", model.reference],
    ["Service", model.fulfillment],
  ];
  let infoY = y;
  for (const [label, value] of info) {
    text(label, 323, infoY, 8, muted);
    for (const row of wrap(value, 142, 8)) {
      text(row, end, infoY, 8, ink, sans, true);
      infoY += 13;
    }
    infoY += 5;
  }
  let customerY = y + 20;
  model.customer.forEach((part, index) => {
    const size = index === 0 ? 12 : 9;
    for (const row of wrap(part, 238, size)) {
      text(row, margin, customerY, size, index === 0 ? ink : muted);
      customerY += size + 5;
    }
  });
  y = Math.max(customerY, infoY) + 26;
  if (model.deliveryAddress) {
    text("DELIVER TO", margin, y, 8, accent);
    y += 17;
    for (const row of wrap(model.deliveryAddress, 470, 9)) {
      text(row, margin, y, 9, muted);
      y += 14;
    }
    y += 20;
  }
  if (y > bottom - 50) nextPage();
  else tableHead();
  for (const item of model.lines) {
    const rows = [
      ...wrap(item.name, 242, 10).map((value) => ({ value, size: 10, color: ink })),
      ...wrap(item.detail, 242, 8).map((value) => ({ value, size: 8, color: muted })),
    ];
    if (!rows.length) rows.push({ value: "Item", size: 10, color: ink });
    if (y + Math.min(rows.length * 15 + 18, 65) > bottom) nextPage();
    let first = true;
    for (const row of rows) {
      if (y + 25 > bottom) nextPage();
      text(row.value, margin, y, row.size, row.color);
      if (first) {
        text(String(item.quantity), 320, y, 10, ink, sans, true);
        text(money(item.rate), 430, y, 10, ink, sans, true);
        text(money(item.amount), end, y, 10, ink, sans, true);
        first = false;
      }
      y += 15;
    }
    y += 10;
    line(y);
    y += 17;
  }
  const totals = [["Subtotal", money(model.subtotal)]];
  if (model.discount) totals.push(["Discount", `−${money(model.discount)}`]);
  if (model.adjustment)
    totals.push([
      "Agreed adjustment",
      `${model.adjustment > 0 ? "+" : "−"}${money(Math.abs(model.adjustment))}`,
    ]);
  const needed = totals.length * 22 + 94;
  if (y + needed > bottom) {
    nextPage(false);
    y += 5;
  }
  y += 9;
  const noteY = y;
  for (const [label, amount] of totals) {
    text(label, 340, y, 9, muted);
    text(amount, end, y, 10, ink, sans, true);
    y += 22;
  }
  page.drawLine({
    start: { x: 340, y: height - y },
    end: { x: end, y: height - y },
    color: accent,
    thickness: 1.5,
  });
  y += 16;
  text(model.isEstimate ? "Estimated total" : "Total", 340, y, 10);
  text("LKR", 340, y + 20, 8, muted);
  text(money(model.total), end, y + 3, 23, ink, sans, true);
  text(model.isEstimate ? "ABOUT THIS ESTIMATE" : "FOR YOUR RECORDS", margin, noteY, 8, accent);
  wrap(model.notice, 235, 8).forEach((row, index) =>
    text(row, margin, noteY + 20 + index * 13, 8, muted),
  );
  doc.getPages().forEach((item, index, pages) => {
    page = item;
    line(782);
    text(`Yellow Girl / ${model.businessLabel}`, margin, 796, 8, muted);
    text(`${model.reference}  /  ${index + 1} of ${pages.length}`, end, 796, 8, muted, sans, true);
  });
  return doc.save();
}

export async function downloadInvoicePdf(model, share = false) {
  const load = async (file) => {
    const response = await fetch(`/fonts/${file}`);
    if (!response.ok) throw new Error("Invoice fonts could not be loaded. Try again.");
    return response.arrayBuffer();
  };
  const text = JSON.stringify(model);
  const [sans, serif, sinhala, tamil] = await Promise.all([
    load(model.business === "cosmetics" ? "FixelText-Regular.ttf" : "Invoice-Mulish.ttf"),
    load("Invoice-Serif.ttf"),
    /[\u0d80-\u0dff]/.test(text) ? load("NotoSansSinhala.ttf") : null,
    /[\u0b80-\u0bff]/.test(text) ? load("NotoSansTamil.ttf") : null,
  ]);
  const bytes = await createInvoicePdf(model, { sans, serif, sinhala, tamil });
  const file = new File([bytes], model.number.replace(/[^A-Za-z0-9_-]/g, "-") + ".pdf", {
    type: "application/pdf",
  });
  if (share && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: model.number });
    return;
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${model.number.replace(/[^A-Za-z0-9_-]/g, "-")}.pdf`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
