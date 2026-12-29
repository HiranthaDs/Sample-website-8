"use client";

import { useState } from "react";
import { invoiceModel } from "./document-model";

export function PdfControls({ invoice, business }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function download(share = false) {
    setBusy(true);
    setError("");
    try {
      const { downloadInvoicePdf } = await import("./pdf-document");
      await downloadInvoicePdf(invoiceModel(invoice, business), share);
    } catch (cause) {
      setError(cause.message || "PDF could not be generated. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button className="reception-button" disabled={busy} onClick={() => download(false)}>
        {busy ? "Preparing PDF…" : "Download PDF"}
      </button>
      <button
        className="reception-button"
        onClick={async () => {
          await document.fonts.ready;
          window.print();
        }}
      >
        Print
      </button>
      {business === "cosmetics" && (
        <button className="reception-button" disabled={busy} onClick={() => download(true)}>
          Share PDF
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
