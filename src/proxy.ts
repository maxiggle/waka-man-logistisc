import { NextResponse, type NextRequest } from "next/server";
import { SITE_ORIGIN } from "@/lib/business";

/**
 * Routing for admin.wakaman.xyz. Every address serves the same deployment;
 * this narrows the admin one down to the admin screens and what they need.
 *
 * It is navigation, not access control. Who may see admin data is decided by
 * firestore.rules and the API routes, whichever address the request came from.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const isAdminScreen = pathname === "/admin" || pathname.startsWith("/admin/");
  // Admins open deliveries from the dashboard. A session belongs to one
  // address, so sending these to the main site would ask them to sign in again.
  const isDelivery = pathname.startsWith("/track/");
  if (isAdminScreen || isDelivery || pathname === "/login") return NextResponse.next();

  if (pathname === "/") return NextResponse.redirect(new URL("/admin", request.url));

  // The admin screens send anyone who isn't an admin to /dashboard. Pointing
  // that back at /admin would loop, so it gets a page that explains instead.
  if (pathname === "/dashboard") return NextResponse.redirect(new URL("/admin/no-access", request.url));

  // Set the parts one by one: resolving a path like "//other.com" against the
  // origin would send people to another website.
  const target = new URL(SITE_ORIGIN);
  target.pathname = pathname;
  target.search = search;
  return NextResponse.redirect(target);
}

export const config = {
  matcher: [
    {
      // Pages only: API routes, build assets and public files work as usual.
      source: "/((?!api/|_next/|.*\\..*).*)",
      // Next requires literals here. admin.localhost is for local development.
      has: [{ type: "host", value: "admin\\.(wakaman\\.xyz|localhost)" }],
    },
  ],
};
