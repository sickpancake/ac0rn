import { ClerkProvider } from "@clerk/nextjs";
import Link from "next/link";
import { SiteHeader } from "@/components/app/site-header";
import { clerkEnabled } from "@/lib/api";
import { APP_HOME, APP_SIGN_IN_URL } from "@/lib/app-url";

export default function ToolsLayout({ children }: { children: React.ReactNode }) {
  const page = (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground">
        Skip to content
      </a>
      <SiteHeader />
      <div id="main" className="flex flex-1 flex-col">{children}</div>
      <footer className="border-t border-white/10 text-sm text-white/45 [&_a]:decoration-white/30 [&_a]:underline-offset-4 [&_a]:transition hover:[&_a]:decoration-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 md:flex-row md:justify-between sm:px-8">
          <p className="max-w-2xl">
            Factors: Environment and Climate Change Canada. Buildings: Town of Oakville Open Data. Benchmarks: Ontario EWRB (OGL–Ontario).
          </p>
          <p>
            <Link href="/methodology" className="underline underline-offset-2">How we calculate</Link>,{" "}
            <Link href="/privacy" className="underline underline-offset-2">Privacy Policy</Link>,{" "}
            <Link href="/privacy#cookies" className="underline underline-offset-2">Cookies</Link>,{" "}
            <Link href="/terms" className="underline underline-offset-2">Terms of Service</Link>, MIT licence,{" "}
            <a href="https://github.com/sickpancake/ac0rn" className="underline underline-offset-2">Source</a>
          </p>
        </div>
      </footer>
    </>
  );

  return clerkEnabled ? (
    <ClerkProvider
      // Shows Privacy and Terms links inside Clerk's sign-in / sign-up modal.
      appearance={{ options: { privacyPageUrl: "/privacy", termsPageUrl: "/terms" } }}
      signInUrl={APP_SIGN_IN_URL}
      signInFallbackRedirectUrl={APP_HOME}
      signUpFallbackRedirectUrl="/onboarding"
    >
      {page}
    </ClerkProvider>
  ) : page;
}
