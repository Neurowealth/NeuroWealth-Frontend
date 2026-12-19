import { NextResponse, type NextRequest } from "next/server";
import {
  isAuthOnlyPath,
  isProtectedPath,
  SESSION_COOKIE_NAME,
  SIGN_IN_PATH,
  POST_SIGN_IN_PATH,
} from "./src/lib/auth-constants";
import { isSessionCookieValid } from "./src/lib/api-auth";
import { checkRateLimit, getRateLimitKey } from "./src/lib/rate-limit";

const AUTH_PAGE_LIMIT = { maxRequests: 30, windowMs: 60_000 };

function isAuthPagePath(pathname: string): boolean {
  return (
    pathname === "/login" ||
    pathname.startsWith("/login/") ||
    pathname === "/signup" ||
    pathname.startsWith("/signup/")
  );
}

export function middleware(request: NextRequest) {
  const cookieValue = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const authenticated = isSessionCookieValid(cookieValue);
  const url = request.nextUrl.clone();

  // Page-level throttle for auth screens. API handlers already rate-limit
  // their own routes; this covers repeated /login and /signup document
  // requests that never hit those handlers. In-memory state is per instance.
  if (isAuthPagePath(url.pathname)) {
    const clientKey = getRateLimitKey(request, "anonymous") ?? "anonymous";
    const limit = checkRateLimit(`auth-page:${url.pathname}:${clientKey}`, AUTH_PAGE_LIMIT);
    if (!limit.allowed) {
      return new NextResponse("Too many requests", {
        status: 429,
        headers: {
          "Retry-After": String(Math.max(1, Math.ceil(limit.retryAfterMs / 1000))),
        },
      });
    }
  }

  if (!authenticated && isProtectedPath(url.pathname)) {
    url.pathname = SIGN_IN_PATH;
    url.searchParams.set(
      "from",
      `${request.nextUrl.pathname}${request.nextUrl.search}`,
    );
    return NextResponse.redirect(url);
  }

  if (authenticated && isAuthOnlyPath(url.pathname)) {
    url.pathname = POST_SIGN_IN_PATH;
    url.searchParams.delete("from");
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Protected routes — redirect unauthenticated users to /login
    "/dashboard/:path*",
    "/profile",
    "/profile/:path*",
    "/settings",
    "/settings/:path*",
    "/onboarding",
    "/onboarding/:path*",
    "/login",
    "/login/:path*",
    "/signup",
    "/signup/:path*",
  ],
};
