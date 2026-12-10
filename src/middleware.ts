import { NextResponse, type NextRequest } from "next/server";
import {
  SESSION_COOKIE,
  verifySessionToken,
  type SessionUser,
} from "@/lib/auth/session";

/**
 * Auth, CORS and security headers.
 *
 * - Pages require a valid session cookie.
 * - `/api/*` accepts either the session cookie or `Authorization: Bearer <jwt>`.
 * - `/api/health` and the JSON login endpoint stay public.
 */

const PUBLIC_PAGES = new Set(["/login"]);
const PUBLIC_API = new Set(["/api/health", "/api/auth/login"]);

function allowedOrigins(): string[] {
  return (process.env.CORS_ALLOWED_ORIGINS ?? "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function applySecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=()",
  );
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  response.headers.set("X-DNS-Prefetch-Control", "off");

  if (process.env.NODE_ENV === "production") {
    response.headers.set(
      "Content-Security-Policy",
      [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "font-src 'self' data:",
        "connect-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'",
      ].join("; "),
    );
    response.headers.set(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains",
    );
  }

  return response;
}

function applyCors(request: NextRequest, response: NextResponse): NextResponse {
  const origin = request.headers.get("origin");
  if (!origin) return response;

  const origins = allowedOrigins();
  if (origins.includes("*")) {
    response.headers.set("Access-Control-Allow-Origin", "*");
  } else if (origins.includes(origin)) {
    response.headers.set("Access-Control-Allow-Origin", origin);
    response.headers.set("Access-Control-Allow-Credentials", "true");
    response.headers.append("Vary", "Origin");
  } else {
    return response;
  }

  response.headers.set(
    "Access-Control-Allow-Methods",
    "GET,POST,OPTIONS",
  );
  response.headers.set(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization",
  );
  response.headers.set("Access-Control-Max-Age", "86400");
  return response;
}

function finish(
  request: NextRequest,
  response: NextResponse,
  isApi: boolean,
): NextResponse {
  applySecurityHeaders(response);
  if (isApi) applyCors(request, response);
  return response;
}

async function readSession(request: NextRequest): Promise<SessionUser | null> {
  const cookieToken = request.cookies.get(SESSION_COOKIE)?.value;
  if (cookieToken) {
    const session = await verifySessionToken(cookieToken);
    if (session) return session;
  }

  const authorization = request.headers.get("authorization");
  if (authorization?.startsWith("Bearer ")) {
    return verifySessionToken(authorization.slice("Bearer ".length).trim());
  }

  return null;
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isApi = pathname.startsWith("/api/");

  // CORS preflight.
  if (isApi && request.method === "OPTIONS") {
    const origin = request.headers.get("origin");
    const origins = allowedOrigins();
    if (origin && !origins.includes("*") && !origins.includes(origin)) {
      return finish(request, new NextResponse(null, { status: 403 }), isApi);
    }
    return finish(request, new NextResponse(null, { status: 204 }), isApi);
  }

  const session = await readSession(request);

  if (isApi && PUBLIC_API.has(pathname)) {
    return finish(request, NextResponse.next(), isApi);
  }

  if (PUBLIC_PAGES.has(pathname)) {
    if (session) {
      return finish(
        request,
        NextResponse.redirect(new URL("/", request.url)),
        isApi,
      );
    }
    return finish(request, NextResponse.next(), isApi);
  }

  if (!session) {
    if (isApi) {
      return finish(
        request,
        NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
        isApi,
      );
    }

    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return finish(request, NextResponse.redirect(loginUrl), isApi);
  }

  return finish(request, NextResponse.next(), isApi);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|txt)$).*)",
  ],
};
