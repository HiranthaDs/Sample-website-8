import { publicEnv } from "@/lib/env/public";

const localHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * Accept same-host browser mutations while keeping production CSRF protection strict.
 * Development treats localhost aliases as the same local origin because Next may receive
 * the request through a different loopback hostname than the one in the browser address bar.
 */
export function isAllowedRequestOrigin(request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;

  try {
    const candidate = new URL(origin);
    const requestUrl = new URL(request.url);
    if (candidate.origin === requestUrl.origin) return true;
    if (candidate.host === request.nextUrl.host && candidate.protocol === requestUrl.protocol)
      return true;

    if (
      process.env.NODE_ENV !== "production" &&
      candidate.protocol === requestUrl.protocol &&
      localHosts.has(candidate.hostname) &&
      localHosts.has(requestUrl.hostname)
    ) {
      return true;
    }

    return candidate.origin === new URL(publicEnv.NEXT_PUBLIC_APP_URL).origin;
  } catch {
    return false;
  }
}
