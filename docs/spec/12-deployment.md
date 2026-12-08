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
