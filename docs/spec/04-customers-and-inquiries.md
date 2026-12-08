# Customers and inquiries

## Customer model

Customers are business-scoped and private. Store normalized phone, optional normalized email, submitted display name, source, status, first/last inquiry timestamps, tags/notes, and contact snapshots on each request. Never expose matches or history to anonymous submitters.

Deduplicate atomically within a business using normalized phone and conservative email matching. An anonymous retry may associate internally but cannot overwrite verified contact details. Cross-business merge is never automatic.

## Unified inquiries

Every order/booking request owns or links one inquiry with a unique non-sensitive reference, business/type/source/status/assignment, timestamps, and navigation to the business record. Internal notes and history are private. This is not a WhatsApp inbox.

## Public submission

- Strict Zod schemas, request/body/quantity/date limits, business and catalogue validation, server-side pricing/offers, normalized phone, idempotency, Turnstile when configured, and rate controls.
- One transaction writes customer association, inquiry, business record/items/snapshots, and initial history.
- Repeating the same idempotency key returns the original reference without duplicate records.
- Responses do not contain customer profiles/history or internal IDs.

## Privacy/retention

Explain why contact data is saved and that staff may contact the customer. Marketing consent is separate and optional. Support authorized correction/export/anonymization while retaining required operational history. CSV export neutralizes formula cells.
