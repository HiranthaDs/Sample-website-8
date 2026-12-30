# Deployment, CI, backup, and recovery

## Cloudflare

Use vinext only after `npx vinext check` and both normal Next.js and vinext builds pass. Keep Worker handlers bounded for the Free 10ms CPU budget, use static assets aggressively, and set secrets in Cloudflare—not tracked files. Preview deployment precedes owner-approved production. Production deployment is never automatic from untrusted pull requests.

## CI

Least-privilege GitHub Actions run `npm ci`, lint/format, unit/integration/security tests, Next/vinext builds, Playwright smoke tests, secret scan, and dependency audit. Pin reviewed actions. Do not use force audit fixes or destructive migrations.

## Database delivery

Review migrations, advisors, and target identity; apply with Supabase CLI v3 `--remote` and hosted-change confirmation. Never run remote reset/seed. Migrations are backward-aware and rollback is documented separately from website rollback.

## Backup/recovery

Back up schema plus authorized operational/content data and separately inventory Storage objects. Keep encrypted backups outside public Git with restricted credentials, retention, and checksums. Test restore into an isolated project before claiming recovery works. Supabase Free is not the sole business-data backup.

## Required environment

Public: Supabase URL/publishable key, application base URL. Server-only: Supabase secret key, optional Turnstile secret, Cloudflare deployment credentials only in CI, and database/pooler credentials only for migration/backup tooling. `.env.example` uses placeholders only.

## Worker build and release

Use Node 22 and npm ci. Build with `npm run cloudflare:check` and test with `npm run cloudflare:preview`. Wrangler uses the generated dist/server/wrangler.json and dist/client assets. Configure the NEXT_PUBLIC_* entries from .env.example as build variables for the intended origin. Supply SUPABASE_SECRET_KEY, ADMIN_DELETE_PIN and configured TURNSTILE_SECRET_KEY as private Worker runtime secrets. Keep local values in ignored .env.local. Apply 20261229180000_workspace_removal.sql before enabling this version. Check login, scoped catalogues, orders and PIN confirmation on a preview using a disposable project. Use the production approval gate in scripts/deploy.mjs after owner authorization.

Cloudflare Git builds must supply NEXT_PUBLIC_APP_URL, NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY under Settings > Build > Build variables and secrets. Use npm run build:vinext as the build command and npx wrangler deploy --config dist/server/wrangler.json as the deploy command. The repository pins Node 22 in .node-version. The build entry point now reports missing variables before compilation.
