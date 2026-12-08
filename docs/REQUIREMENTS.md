# Requirements map

Yellow Girl is one brand with three distinct commercial businesses. The platform includes public sites, centralized administration, real persistence, business-scoped permissions, CRM, Restaurant and Cosmetics order requests, Villa booking requests/reservations, offers, structured content, locations, media, reports, and operational audit history.

## Non-negotiable product rules

- A public request is saved before an optional WhatsApp click-to-chat action.
- Orders and bookings are requests until staff explicitly confirms them; no online payments or automatic WhatsApp delivery.
- Public customers do not need accounts and cannot retrieve private history.
- Restaurant, Villa, and Cosmetics staff see only authorized business records. Super admins see all businesses.
- The initial owner account is a super admin across all businesses and can invite/manage additional admins subject to final-super-admin protection.
- Villa availability is based on physical inventory, confirmed reservations, checked-in stays, and explicit blocks. Concurrent overlapping confirmations cannot both succeed.
- Admin functionality must be complete on mobile and desktop.
- Content, locations, contacts, offers, and catalogues are editable without source changes. Draft and live states are distinct.
- Real business facts, media, addresses, contact details, prices, ingredients, reviews, availability, and claims must come from the client.

## Route contract

- Brand: `/`, `/privacy`, `/terms`.
- Restaurant: `/restaurant`, `/restaurant/menu`, `/restaurant/menu/[slug]`, `/restaurant/offers`, `/restaurant/gallery`, `/restaurant/about`, `/restaurant/contact`.
- Villa: `/villa`, `/villa/rooms`, `/villa/rooms/[slug]`, `/villa/booking`, `/villa/offers`, `/villa/facilities`, `/villa/gallery`, `/villa/about`, `/villa/contact`.
- Cosmetics: `/cosmetics`, `/cosmetics/products`, `/cosmetics/products/[slug]`, category/collection pages, offers, about, contact.
- Admin: `/admin` plus email and password sign-in and recovery, business workspaces, orders/bookings/calendar/customers/catalogues/offers/content/location/settings, and global customers/inquiries/media/reports/users/activity/profile.

Detailed acceptance rules live in `docs/spec/` and the milestone plan.
