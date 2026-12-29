# Administration experience

## Principles

Use business language, obvious primary actions, sensible defaults, progressive disclosure, and real loading/empty/error states. Every authorized desktop operation has a usable mobile equivalent.

## Desktop

- Collapsible navigation, business switcher, global and business dashboards, breadcrumbs, search, contextual create/edit/publish actions.
- Server-paginated tables with filters, sorting, status/date controls, column choices where useful, and safe bulk operations.
- No fabricated dashboard values. Estimated, agreed, completed, and paid values are labelled distinctly.

## Mobile

- Compact top bar, drawer, permission-aware bottom navigation, quick create, safe-area padding, card/list views rather than squeezed tables.
- Full-screen or sectioned editors, 44px targets, correct keyboard types, sticky actions that do not obscure content, unsaved-change protection, camera/gallery media flow.
- Booking agenda/list alternative, upcoming arrivals/departures, customer contact and status actions are first-class.

## Administration scope

Catalogues, customers, inquiries, orders, bookings/calendar/blocks, offers, locations, structured website content, media, publication, reports/exports, admins/memberships, audit activity, settings, and profile/password management.

## Workspace interactions and installation

The global Overview groups catalogue cards by authorized business. A business Overview shows its own dishes, products or room types. Selecting a card opens the record actions. New offers start with a catalogue selection and accept a preselected record from Overview. Categories use a native dropdown of non-archived records. Staff manage categories in the category editor.

On phones, actions, installation help and editorial save confirmations open in a bottom sheet. Larger screens use a centered dialog. A confirmed editorial save offers Back to Overview and Continue editing. The Workspace navigation includes the scoped Activity log.

Open the admin login page or the workspace menu and select **Install app**. The admin manifest starts at the protected Overview. Chromium can show its native installation prompt. Safari offers installation through its platform menu. Installation requires HTTPS or localhost. The workspace uses a scoped service worker and a static reconnect screen. Customer records, admin pages and submissions are never stored in service-worker caches or queued for offline submission.

The workspace finder searches destinations in the administrator's assigned businesses. Open it from the app bar or with Ctrl/Cmd + K. Business sections use grouped settings rows and a section switcher. Catalogue editors group fields by purpose, and Overview cards support a name filter. A phone sheet can be dismissed with its handle, a downward drag, Escape or its action buttons.
