# Testing

## Unit

Money/discount/offer precedence, date/night calculations, guest limits, phone normalization, WhatsApp encoding, state transitions, permissions, image contracts, and overlap helpers.

## Integration/database

Customer deduplication; atomic/idempotent inquiry/order/booking creation; price/contact snapshots; publication concurrency; media references; audit records; constraints/indexes; allowed transitions; duplicate retry behavior.

## Security

Use anonymous and restricted authenticated identities to test every operation and cross-business path. Cover direct Data API/RPC bypasses, customer/order/booking reads, membership/role changes, suspension, temporary-password boundaries, manipulated prices/offers, storage paths, unpublished content, unsafe upload/redirect/cache behavior. Secret-key-only tests are insufficient.

## Critical Villa concurrency

Test same-unit overlapping confirmations including simultaneous transactions, adjacent stays, blocks, cancellation release, reassignment, date changes, pending inquiries, and invalid capacity.

## End-to-end

Mobile/desktop customer request flows for all businesses; admin login and status workflows; Villa assign/confirm/check-in/out; content draft/preview/publish; offer activation/expiry; media compression/upload. Record browser/device limits honestly.
