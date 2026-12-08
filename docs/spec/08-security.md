# Security

## Authentication

Supabase Auth owns email and password credentials, recovery, sessions, and invitations. Public admin signup is disabled. Server protection calls `getClaims()` and checks active profiles and memberships. New administrators replace their temporary password before using admin tools. Session refresh occurs in Next.js proxy code and propagates no-cache headers.

## Authorization

Protected memberships contain active/suspended state, role, business scope, and permission grants. Initial owner is `super_admin` across all businesses. Super admins may invite/assign admins but cannot remove/demote the final active super admin. Users cannot change their own protected role/scope.

## RLS/grants

Enable and force RLS where appropriate; revoke broad defaults; grant only needed table/function access. Public users can read only approved published projections. Policies combine authenticated role with indexed membership/ownership predicates and both `USING`/`WITH CHECK` for updates. Views are security-invoker. Privileged functions use fixed empty search paths, fully qualified names, identity/permission checks, and explicit execute grants.

## Public boundary

Apply content type/body limits, schema allowlists, canonicalization, idempotency, Turnstile, rate controls, safe errors, restricted URLs, and server revalidation of money/availability. Never expose a generic secret-key proxy.

## Additional controls

Security headers, CSP rollout, CSRF/origin controls for cookie mutations, safe redirects, upload MIME/dimension checks, no public draft storage, cache isolation, dependency/secret scans, restricted CSV export, and non-sensitive audit details.
