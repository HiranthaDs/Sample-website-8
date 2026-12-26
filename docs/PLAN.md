# Implementation plan

## Active milestone: M3 — Restaurant order-request release gate

Reception/offers extension is implemented locally; see `docs/RECEPTION.md`.
Release also requires the reviewed `20261226050451_reception_bookings_invoices_audit.sql`
migration after the pending Villa and Restaurant migrations. Confirm production
approval for the new migration before applying it.

Food Hut/Cosmetics invoices additionally require
`20261226052258_order_invoice_documents.sql`; see `docs/INVOICES.md` for the
document workflow, sample PDFs and verification.

1. Verify the new Restaurant order migration and restricted-role SQL tests against a disposable Supabase/Postgres database.
2. Review the exact production target and apply the Restaurant and pending Villa migrations only with owner approval.
3. Verify a saved Restaurant request, admin status action, and WhatsApp handoff against the deployed version.
4. Continue Cosmetics basket and broader CRM work after this release gate.

## Milestones

- **M1 Database/security:** schema, migrations, Auth, memberships, RLS, Storage, idempotent submissions, security tests, initial super admin.
- **M2 Design/brand:** tokens, public layouts, responsive admin shells, brand homepage.
- **M3 Restaurant:** menu CMS, basket, saved order requests, status workflow, customer history, WhatsApp handoff.
- **M4 Villa:** room/inventory CMS, request pricing, calendar, blocks, database conflict protection, confirmation/check-in/out.
- **M5 Cosmetics:** products/variants/collections, basket, saved requests, stock-safe admin workflow.
- **M6 Shared CRM:** customers, inquiry inbox, notes, histories, privacy-aware merge/export.
- **M7 Offers/content:** deterministic offers, locations, structured CMS, revisions, preview/publishing.
- **M8 Media:** browser compression, private drafts/public assets, metadata, quota visibility, lifecycle.
- **M9 Reports/usability:** real dashboards, filters, exports, mobile workflow polish.
- **M10 SEO/performance/a11y:** structured data, sitemap, caching, payload budgets, WCAG verification.
- **M11 Independent security review:** RLS, storage, auth, public abuse, cross-business isolation, dependencies.
- **M12 Deployment/handover:** CI, Cloudflare preview, approved production release, backup/restore evidence, guides.

## Gates

- Never scale frontend breadth before the M0 vertical slice proves persistence and authorization.
- Never apply a remote migration until SQL is reviewed and the exact hosted target is shown.
- Never call content live until the matching deployment/version is verified.
- Production deployment and destructive remote operations require explicit owner approval.
