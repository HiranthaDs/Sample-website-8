// Keep administration online-only. Only a failed full-page navigation gets a static fallback.
self.addEventListener("install", (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (
    request.mode !== "navigate" ||
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    !/^\/admin(?:\/|$)/.test(url.pathname)
  )
    return;
  event.respondWith(
    fetch(request).catch(
      () =>
        new Response(
          '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Yellow Girl Workspace</title><style>body{margin:0;min-height:100svh;display:grid;place-items:center;background:#f7f9ff;color:#123458;font:1rem/1.6 system-ui}main{max-width:24rem;margin:1rem;padding:2rem;border-radius:2rem;background:white}h1{line-height:1.12}a{display:inline-block;border-radius:2rem;background:#d3e3fd;color:#123458;padding:.7rem 1.3rem}</style><main><strong>Yellow Girl Workspace</strong><h1>You are offline</h1><p>Reconnect to load your workspace and save changes.</p><a href="">Try again</a></main></html>',
          {
            status: 503,
            headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
          },
        ),
    ),
  );
});
