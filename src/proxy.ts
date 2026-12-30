import { NextResponse, type NextRequest } from "next/server";
import { SITE_ORIGIN, isDriverAddress } from "@/lib/business";

/**
 * Routing for admin.wakaman.xyz and driver.wakaman.xyz. Every address serves
 * the same deployment; this narrows each one down to its own screens and what
 * they need. The main site has no rules here.
 *
 * It is navigation, not access control. Who may see what is decided by
 * firestore.rules and the API routes, whichever address the request came from.
 */
export function proxy(request: NextRequest) {
  const host = (request.headers.get("host") ?? "").split(":")[0].toLowerCase();
  return isDriverAddress(host) ? driverRoute(request) : adminRoute(request);
}

function adminRoute(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isAdminScreen = isUnder(pathname, "/admin");
  // Admins open deliveries from the dashboard. A session belongs to one
  // address, so sending these to the main site would ask them to sign in again.
  const isDelivery = pathname.startsWith("/track/");
  if (isAdminScreen || isDelivery || pathname === "/login") return NextResponse.next();

  if (pathname === "/") return NextResponse.redirect(new URL("/admin", request.url));

  // The admin screens send anyone who isn't an admin to /dashboard. Pointing
  // that back at /admin would loop, so it gets a page that explains instead.
  if (pathname === "/dashboard") return NextResponse.redirect(new URL("/admin/no-access", request.url));

  return toMainSite(request);
}

/**
 * The mobile app loads this address, and it opens any other address in the
 * phone's browser. So every screen a rider needs has to stay here.
 */
function driverRoute(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  // Both pages serve customers unless told otherwise.
  if (pathname === "/login" && !searchParams.has("redirect")) {
    return NextResponse.redirect(new URL("/login?redirect=/rider/active", request.url));
  }
  if (pathname === "/register" && searchParams.get("as") !== "rider") {
    return NextResponse.redirect(new URL("/register?as=rider", request.url));
  }

  if (
    pathname === "/" || // sends riders to sign-up or their jobs: src/app/page.tsx
    pathname === "/login" ||
    pathname === "/register" ||
    isUnder(pathname, "/rider") ||
    pathname.startsWith("/track/") ||
    pathname.startsWith("/download/")
  ) {
    return NextResponse.next();
  }

  if (pathname === "/dashboard") return NextResponse.redirect(new URL("/rider/active", request.url));

  return toMainSite(request);
}

function isUnder(pathname: string, root: string) {
  return pathname === root || pathname.startsWith(`${root}/`);
}

function toMainSite(request: NextRequest) {
  // Set the parts one by one: resolving a path like "//other.com" against the
  // origin would send people to another website.
  const target = new URL(SITE_ORIGIN);
  target.pathname = request.nextUrl.pathname;
  target.search = request.nextUrl.search;
  return NextResponse.redirect(target);
}

export const config = {
  matcher: [
    {
      // Pages only: API routes, build assets and public files work as usual.
      source: "/((?!api/|_next/|.*\\..*).*)",
      // Next requires literals here. The localhost names are for local development.
      has: [{ type: "host", value: "(?:admin|driver)\\.(?:wakaman\\.xyz|localhost)" }],
    },
  ],
};
