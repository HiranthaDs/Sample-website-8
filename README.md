# Yellow Girl platform

One Next.js application for the Yellow Girl brand, Food Hut, Villa, Cosmetics, and their role-based admin workspaces. Supabase provides Auth, PostgreSQL, Row Level Security, and Storage. The production target is Cloudflare Workers on the Free-compatible Vinext path.

## Local setup

1. Copy `.env.example` to `.env.local` and fill only your own environment values.
2. Install exact dependencies with `npm install`.
3. Start the standard development server with `npm run dev`.
4. Open `http://localhost:3000/admin/login` for administration.

At `/admin/login`, select **Villa**, **Food Hut**, or **Cosmetics**, then sign in with your administrator email and password. The **Owner sign-in** link opens brand-wide controls. The first global super administrator is already assigned in the linked Supabase project. Owners can open **Administrators** to assign business-specific roles. Newly delegated accounts replace their temporary password on first sign-in.

Food Hut uses the existing `/restaurant` URL. Villa and Cosmetics are at `/villa` and `/cosmetics`. Each workspace has its own catalogue and publishing tools.

Do not place passwords or secret keys in source files. The publishable key is browser-safe; `SUPABASE_SECRET_KEY` is server-only. Credentials shared through chat should be rotated before production.

## Updating the public sites

| Workspace | Content and images                                                        |
| --------- | ------------------------------------------------------------------------- |
| Food Hut  | Up to 3 images per menu item. Up to 1 image per offer, package, or event. |
| Villa     | Up to 6 images per room, gallery, offer, package, or event.               |
| Cosmetics | Up to 3 images per product, gallery, offer, package, or bundle.           |

Use **Website** for the homepage, gallery and About content, and **Location** or **Contact** to publish the phone number, email, and directions used by public contact buttons. Add descriptions that explain each image. The browser resizes and re-encodes the selected images before uploading, with a maximum of 220 KB per image. The first image is the cover.

**Save draft** stores an unpublished record or updates the private draft of an editorial page. **Publish** makes it public. **Save changes** updates a live listing and **Unpublish** hides it. Publishing a room describes the room type. Physical inventory and booking workflow are tracked separately.

Image uploads and room amenities use the schema in `20261130034144_business_editorial_tools.sql`. Apply it together with `20261130043411_admin_password_only.sql` on a disposable or approved target through the repository's migration workflow. Editors can save text-only catalogue and room details on the earlier schema. The public sites read published content at request time.

## Verification

```text
npm run lint
npm test
npm run build
npm run build:vinext
npm audit --audit-level=high
```

`npm run build:vinext` produces a local Cloudflare Worker bundle but does not deploy it. Production deployment remains guarded and requires explicit owner approval.

Database migrations live in `supabase/migrations`. See `docs/PLAN.md`, `docs/PROGRESS.md`, and `docs/spec` for implementation status and product rules.
