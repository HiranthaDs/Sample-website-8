# Offers, reception bookings, invoices and activity

## Offers

In each business portal, open Offers → Add offer. Existing non-archived room types,
menu items or Cosmetics products appear immediately, including draft/unpublished
records labelled with their status. Search and select one record, or explicitly
choose all items/a category. Records remain scoped to the current business.
Catalogue loading pages through the database rather than stopping at its default
row limit. Existing offer validation, publication and pricing rules still apply.

## Reception bookings

Open Villa → Bookings → Add booking. Enter guest contact information, dates and
select one or more **physical rooms**. Allocate adults/children to each room. An
optional agreed amount is the total for that room for the entire stay, in LKR.
If it is blank, the database calculates nightly estimates using room rates and
pricing rules. Add physical units under Inventory before creating bookings.

Saving confirms all rooms in one transaction. Invalid capacity, inactive units or
any conflict rolls the whole request back. Confirmed rooms and active inventory
blocks share the existing PostgreSQL exclusion constraint. Checkout/check-in on
the same date is allowed; pending website requests do not reserve rooms. Repeating
an unchanged request with the same key returns the saved group.

## Invoices

Use Invoice / print on any saved website or reception booking. Multi-room reception
bookings share one inquiry and one document. Generate saved invoice persists the
guest, room, date, price and source snapshots before printing. Use Print / save PDF
to open the browser print dialog. The printed page excludes the administration UI.

Without agreed totals for every room, the document is a **pro forma estimate**.
Save agreed amounts in the booking list, then Generate final invoice. The earlier
estimate stays saved; the invoice page prefers the final invoice. Repeated issuance
returns the existing document of that type. Final billed amounts cannot be changed
through the agreed-amount operation. Neither document claims that payment occurred.
No payment processing, tax computation or statutory tax-invoice registration is added.

## Reception monitor

Use Show calendar in full screen. Month/week schedules show physical rooms,
confirmed/checked-in guests, guest counts, date blocks, today, arrivals/departures,
and pending-request counts. Filter by room type, choose a month, navigate weeks and
select a reservation for its stay details/invoice. Refresh runs every minute;
Refresh also requests a new server render. Browsers without the Fullscreen API use
an expanded viewport. Exit full screen/Escape returns to the normal page. A booking
list remains available beneath the calendar. This is an authenticated staff display.

## Activity reports

Activity log is available in all three workspaces. Database triggers automatically
save booking, offer/target and inventory/block insert/update events. Invoice issuance
and reception group creation are also recorded. Logs contain entity/actor IDs and
status information; guest contacts and requests are excluded. Ordinary roles cannot
edit/delete logs. Business administrators can read their own business activity;
global owners can read all scopes. Other roles need an explicit `audit.read` grant.

Save this report page (CSV) downloads the displayed 50 records. Navigate pages to
review earlier activity. CSV timestamps are stored UTC; the on-screen report formats
timestamps in Asia/Colombo. Report exports are local downloads.

## Database release and verification

The production target is `yellowGirl` (`acjblexagevmdcidyafm`). These migrations are
pending and must be applied in order with the owner's approval:

1. `20261206144411_villa_stay_requests.sql`
2. `20261206161018_restaurant_order_requests.sql`
3. `20261226050451_reception_bookings_invoices_audit.sql`

The new RPCs use authenticated identity, protected permissions, fixed search paths
and restricted execution. Invoices use RLS with business-scoped booking-read access.
Application error states report missing database support instead of claiming a save.

Run `npm run check` for the application gate. For a disposable in-memory PostgreSQL
verification without adding a project dependency, run in PowerShell from the repo:

```powershell
$taskDbDir = Join-Path $env:TEMP 'yellow-girl-db-verification'
npm install --prefix "$taskDbDir" @electric-sql/pglite@0.6.4 --no-audit --no-fund
node scripts/verify-database.mjs "$taskDbDir"
```

The verifier applies every migration, then executes reception, editorial, Restaurant
and public-boundary SQL suites using anonymous/restricted authenticated roles.
Auth/Storage use minimal local schema shims; built-in UUID generation replaces the
unused pgcrypto extension. This does not verify Supabase HTTP behavior, real Auth or
simultaneous connections. Real concurrent confirmation checks remain a hosted/local
PostgreSQL release gate. Hosted verification must use the reviewed production target;
the fixture SQL files must never run against production.
