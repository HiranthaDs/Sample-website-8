import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";

import { publicEnv } from "@/lib/env/public";

function copySessionHeaders(source, target) {
  source.cookies.getAll().forEach((cookie) => target.cookies.set(cookie));
  for (const header of ["cache-control", "expires", "pragma"]) {
    const value = source.headers.get(header);
    if (value) target.headers.set(header, value);
  }
  return target;
}

export async function updateSession(request) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    publicEnv.NEXT_PUBLIC_SUPABASE_URL,
    publicEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers = {}) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, options);
          });
          Object.entries(headers).forEach(([key, value]) => {
            supabaseResponse.headers.set(key, value);
          });
        },
      },
    },
  );

  // Keep this immediately after client creation. It verifies the cookie token
  // and performs refresh-token rotation exactly once at the request boundary.
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const path = request.nextUrl.pathname;
  const isAuthPage = path.startsWith("/admin/login") || path.startsWith("/auth/");
  const isAdminPage = path.startsWith("/admin") && !isAuthPage;
  const isProfilePage = path === "/admin/profile";

  if (!claims && isAdminPage) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/admin/login";
    loginUrl.search = "";
    loginUrl.searchParams.set("next", path);
    return copySessionHeaders(supabaseResponse, NextResponse.redirect(loginUrl));
  }

  if (
    claims &&
    isAdminPage &&
    !isProfilePage &&
    claims.app_metadata?.must_change_password === true
  ) {
    const profileUrl = request.nextUrl.clone();
    profileUrl.pathname = "/admin/profile";
    profileUrl.search = "";
    profileUrl.searchParams.set("required", "password");
    profileUrl.searchParams.set("next", path);
    return copySessionHeaders(supabaseResponse, NextResponse.redirect(profileUrl));
  }

  return supabaseResponse;
}
