# Media optimization

## Browser pipeline

Validate selected type/size and decoded dimensions; fix orientation; remove metadata; preserve aspect ratio/transparency where needed; never upscale; resize and encode WebP with JPEG/PNG fallback; adapt quality to a minimum threshold; show before/after preview and sizes; upload only approved derivatives.

Targets are budgets, not guarantees: thumbnails 320px/15–30KB, Restaurant 800px/50–100KB, Cosmetics 960px/60–120KB, Villa 1280px/100–180KB, gallery 1600px/120–220KB, hero 1920px/180–300KB, logos under roughly 50KB.

Process batches with bounded concurrency, revoke object URLs, expose progress/cancel/retry/reorder/cover/alt controls, and report unsupported HEIC/HEIF clearly.

### Implemented editor pipeline

- Source cap: 20 MB and 50 megapixels. A bounded 256 KB JPEG/PNG/WebP header
  inspection rejects known oversized dimensions before decode. AVIF or unfamiliar
  headers still require the browser decoder and a post-decode dimension check.
- Feature-detected ImageBitmap decode applies EXIF orientation and asks for native
  downsampling when both source axes exceed the requested width. An image-element
  decoder supports browsers that lack or reject ImageBitmap. One image is processed
  at a time; native decoding itself is not interruptible on every browser.
- WebP encoding preserves transparency. Quality steps are 0.86/0.78/0.70/0.62, with
  soft budgets of 100/120/180 KB by target width and a mandatory 220 KB server cap.
  Preserve target resolution when an image fits the hard cap; reduce dimensions
  only when necessary. Never upscale. Canvas derivatives remove source metadata.
- JPEG fallback is used when WebP encoding is unavailable. It applies a white
  background, which the preview explicitly labels. Transparent logos requiring
  alpha should use a browser with WebP encoding; PNG derivatives are not currently
  accepted by the editorial persistence contract.
- The editor shows per-image progress and actual before/after sizes/dimensions,
  keeps successful images when another fails, supports Stop processing and retry,
  and releases decoded images, canvases and object URLs. Stopping takes effect at
  the next async boundary and retains completed previews.
- Browser regression tests verify orientation, alpha, JPEG fallback, dimensions,
  byte caps and compatibility with the server's derivative parsers.

## Storage/security

Separate private draft and published public buckets. Use immutable generated paths such as `business-id/media-id/version/main.webp`; never include personal data. Enforce bucket MIME/size restrictions and RLS. Reject SVG/HTML/executables. Track dimensions, MIME, bytes, checksum, use, alt text, state, and references.

Prevent deletion of referenced published assets. Delete objects through Storage APIs before metadata cleanup. Deduplicate only within an authorized business. Show usage by business and conservative 70/85/95% warnings; never auto-delete to make room.
