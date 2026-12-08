# Villa bookings

## Model and calculations

Separate public room types from physical inventory units. Use date-only check-in/check-out, half-open ranges, positive night count, guest/capacity limits, per-night price snapshots, applicable offer snapshot, original estimate, and separate final agreed amount.

Deterministic pricing precedence: explicit special-date rule, eligible seasonal/weekend rule, active room offer, promotional rate, then standard rate. Use at most one best offer unless an approved rule says otherwise. Preserve every applied nightly snapshot.

## States

Pending inquiry → contacted → confirmed → checked in → checked out. Pending/contacted may become rejected/cancelled; confirmed may become cancelled/no-show subject to policy. Every transition records actor/time/from/to and is enforced by trusted code/database logic.

## Conflict protection

- Confirmed and checked-in bookings assigned to a unit create a reserved half-open `daterange`.
- Explicit inventory blocks reserve dates independently.
- PostgreSQL exclusion constraints/transactional checks prevent overlap for one unit, including simultaneous confirmations and date/unit changes.
- Adjacent checkout/check-in is allowed by default. Pending inquiries do not block.
- A conflict leaves the inquiry intact and returns a clear alternative-selection error.

## Calendar

Desktop month/week/unit schedule plus filters and detail panel. Mobile month/agenda/upcoming/availability summary. Both have an accessible list view and status text in addition to color.
