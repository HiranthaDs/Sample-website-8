# SEO, performance, and accessibility

## SEO/AEO

Published public pages need crawlable HTML, unique titles/descriptions/canonicals, Open Graph, sitemap/robots, semantic headings, breadcrumbs, internal links, correct statuses/404s, and redirect management. Use only verified Organization/Restaurant/Menu/Lodging/Product/Offer structured data; never invent reviews, ratings, addresses, hours, prices, or availability. Exclude admin, drafts, and private records from indexing.

## Performance

Static assets and public snapshots are preferred; use bounded ISR/cache freshness for time-sensitive offers. Minimize client JavaScript/third parties, select explicit database fields, cursor-paginate, lazy-load maps/galleries, use thumbnails in lists, and pre-generated responsive image variants. No global realtime or expensive dynamic image endpoint.

Cloudflare Free currently provides 100,000 Worker requests/day and 10ms CPU/invocation; static asset requests are free/unlimited. Treat the 10ms CPU budget as an architectural constraint and measure vinext output. Supabase Free quotas and inactivity behavior must be rechecked immediately before production because provider limits change.

## Accessibility/responsiveness

Target WCAG 2.2 AA, keyboard and screen-reader operation, visible focus, contrast, error/status announcements, reduced motion, logical order, 44px touch targets, and list alternatives for complex tables/calendars. Verify from 320px through ultrawide, mobile landscape, Chromium/Firefox/WebKit where supported; do not equate emulation with a real device.
