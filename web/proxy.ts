import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const isPrivate = createRouteMatcher(["/dashboard(.*)", "/onboarding(.*)", "/b(.*)"]);

// Demo mode (no Clerk key): pass every request through, no login.
export default process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
  ? clerkMiddleware(async (auth, req) => {
      // Funnel: signed-in visitors skip the landing page and land on their dashboard.
      if (req.nextUrl.pathname === "/" && (await auth()).userId) return NextResponse.redirect(new URL("/dashboard", req.url));
      if (isPrivate(req)) await auth.protect();
    })
  : () => NextResponse.next();

export const config = {
  matcher: ["/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|pmtiles)).*)", "/(api|trpc)(.*)"],
};
