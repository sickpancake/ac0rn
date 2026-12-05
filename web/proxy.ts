import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { APP_SIGN_IN_URL, APP_URL } from "@/lib/app-url";

const isPrivate = createRouteMatcher(["/dashboard(.*)", "/onboarding(.*)", "/b(.*)"]);
const appHost = APP_URL ? new URL(APP_URL).host : null;
// Pages served on the landing host; everything else moves to the app host.
const LANDING_PATHS = new Set(["/", "/terms", "/privacy"]);

function appHome(req: NextRequest) {
  if (appHost && req.nextUrl.pathname === "/") {
    const url = req.nextUrl.clone();
    url.pathname = "/home";
    return NextResponse.rewrite(url);
  }
}

const authenticate = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
  ? clerkMiddleware(async (auth, req) => {
      // Funnel: signed-in visitors skip the landing (or the app host's home) and land on their dashboard.
      if (req.nextUrl.pathname === "/" && (await auth()).userId) return NextResponse.redirect(new URL("/dashboard", req.url));
      if (isPrivate(req)) await auth.protect();
      return appHome(req);
    }, { signInUrl: APP_SIGN_IN_URL })
  : null;

export default function proxy(req: NextRequest, event: NextFetchEvent) {
  const { pathname, search } = req.nextUrl;
  // Route to the app host before Clerk can start a session handshake on the landing host.
  if (appHost && req.headers.get("host") !== appHost) {
    return LANDING_PATHS.has(pathname) ? NextResponse.next() : NextResponse.redirect(APP_URL + pathname + search);
  }
  return authenticate ? authenticate(req, event) : appHome(req) ?? NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|pmtiles)).*)", "/(api|trpc)(.*)"],
};
