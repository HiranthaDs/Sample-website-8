# Branded invoices

Food Hut and Cosmetics: open Orders → Invoice / PDF on a saved order. Generate a
saved document, then use Download PDF or Print. Readers can reopen issued documents;
issuing requires `orders.write`, an active business membership and a completed
temporary-password change. Cosmetics invoices use existing saved Cosmetics orders;
this extension does not introduce a Cosmetics checkout or create fictional orders.

Leaving the agreed amount blank creates a pro forma estimate. Entering the agreed
total creates a final invoice, preserving any earlier estimate. Agreed adjustments
and item/order discounts are shown separately. Totals must reconcile with the saved
item snapshots before issuance. Final invoice retries return the same document;
the agreed amount is locked once the final invoice exists. Issuance is audited.

The invoice snapshots customer contact, quantities, variants/SKUs, original prices,
discounts, fulfillment, published seller contacts, and totals. It does not depend on
later catalogue edits. No payment, tax, tax-registration number, due date or address
is invented. Invoices do not assert that an order was paid.

The shared A4 design uses the existing Yellow Girl wordmark typography, business
accent rules, a clear billing/details hierarchy, right-aligned figures and a quiet
footer. The same document family is used for Villa. The dedicated PDF is vector
text with embedded fonts, automatic row wrapping, repeating table headers,
continuation pages, page numbering and protected totals/footer space. Download
generation runs locally in the authenticated browser; only static fonts are fetched,
and customer data is not sent to a PDF service. Heavy PDF modules load on demand.

Print uses a separate A4 stylesheet that hides administration controls. Browser
print settings can add their own URL/header/footer; disable browser headers/footers
for the intended layout, or use Download PDF for the fixed generated layout.

## Non-production examples

- [Food Hut sample](examples/restaurant-sample-invoice.pdf)
- [Cosmetics sample](examples/cosmetics-sample-invoice.pdf)

These documents use explicit sample customer/product names and sample amounts.
They do not represent actual orders or catalogue prices. Source fixtures are in
`tests/fixtures/invoices.js`.

## Fonts

`Invoice-Mulish.ttf` is the static 400-weight instance of the existing licensed
Mulish WOFF2. `Invoice-Serif.ttf` is the existing Instrument Serif font converted to
TrueType. Their original OFL licenses remain alongside the fonts. Static TrueType
instances are needed for reliable PDF font embedding. Conversion used fontTools;
Python is not an application/runtime dependency.

Sinhala and Tamil PDFs use static 400-weight Noto Sans Sinhala/Tamil instances from
the [Google Fonts repository](https://github.com/google/fonts/tree/main/ofl), with
their OFL licenses. Fallback fonts load only when those scripts are present. Other
unsupported scripts report a clear error and offer the browser Print path instead
of silently dropping characters.

## Release and verification

`20261226052258_order_invoice_documents.sql` adds the order invoice table, scoped RLS,
authorized issuance RPC, final-amount protection and audit writes. It follows the
previous pending migrations documented in `RECEPTION.md`. Production activation
requires owner approval and an application release; this implementation has not
applied hosted schema changes.

Run `npm run check`, the invoice/access browser tests, and the disposable verifier
from `RECEPTION.md`. The verifier now includes `order-invoice-boundaries.sql`.
PDF tests cover exact money, reconciliation, A4/page counts, long descriptions and
Sinhala/Tamil text. Manual checks render actual PDF pages, review text extraction
and verify browser downloads and print isolation. The database tests use restricted
identities for cross-business reads/writes, temporary-password denial, snapshot
immutability, discounts, agreed adjustments and duplicate issuance.
