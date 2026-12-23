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

function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function buildCsp(nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self' https:",
    "frame-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

export function middleware(request: NextRequest) {
  const nonce = generateNonce();
  const csp = buildCsp(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);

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
    const response = NextResponse.redirect(url);
    response.headers.set("Content-Security-Policy", csp);
    response.headers.set("x-nonce", nonce);
    return response;
  }

  if (authenticated && isAuthOnlyPath(url.pathname)) {
    url.pathname = POST_SIGN_IN_PATH;
    url.searchParams.delete("from");
    const response = NextResponse.redirect(url);
    response.headers.set("Content-Security-Policy", csp);
    response.headers.set("x-nonce", nonce);
    return response;
  }

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("x-nonce", nonce);
  return response;
}

export const config = {
  matcher: [
    // Apply nonce-based CSP to all routes except static assets and API routes
    "/((?!api|_next/static|_next/image|favicon.ico).*)",
  ],
};