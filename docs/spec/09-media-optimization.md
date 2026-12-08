# Media optimization

## Browser pipeline

Validate selected type/size and decoded dimensions; fix orientation; remove metadata; preserve aspect ratio/transparency where needed; never upscale; resize and encode WebP with JPEG/PNG fallback; adapt quality to a minimum threshold; show before/after preview and sizes; upload only approved derivatives.

Targets are budgets, not guarantees: thumbnails 320px/15–30KB, Restaurant 800px/50–100KB, Cosmetics 960px/60–120KB, Villa 1280px/100–180KB, gallery 1600px/120–220KB, hero 1920px/180–300KB, logos under roughly 50KB.

Process batches with bounded concurrency, revoke object URLs, expose progress/cancel/retry/reorder/cover/alt controls, and report unsupported HEIC/HEIF clearly.

## Storage/security

Separate private draft and published public buckets. Use immutable generated paths such as `business-id/media-id/version/main.webp`; never include personal data. Enforce bucket MIME/size restrictions and RLS. Reject SVG/HTML/executables. Track dimensions, MIME, bytes, checksum, use, alt text, state, and references.

Prevent deletion of referenced published assets. Delete objects through Storage APIs before metadata cleanup. Deduplicate only within an authorized business. Show usage by business and conservative 70/85/95% warnings; never auto-delete to make room.
