import { ClerkProvider } from "@clerk/nextjs";
import Link from "next/link";
import { SiteHeader } from "@/components/app/site-header";
import { clerkEnabled } from "@/lib/api";
import { APP_HOME, APP_SIGN_IN_URL } from "@/lib/app-url";

const CLERK_APPEARANCE = {
  options: { privacyPageUrl: "/privacy", termsPageUrl: "/terms" },
  variables: {
    colorBackground: "#141414",
    colorForeground: "#fafafa",
    colorMutedForeground: "rgba(255, 255, 255, 0.62)",
    colorPrimary: "#fafafa",
    colorPrimaryForeground: "#0d0d0d",
    colorInput: "rgba(255, 255, 255, 0.06)",
    colorInputForeground: "#fafafa",
    colorBorder: "rgba(255, 255, 255, 0.12)",
    colorRing: "rgba(255, 255, 255, 0.55)",
    colorDanger: "#fafafa",
    colorNeutral: "#fafafa",
    fontFamily: "var(--font-host-grotesk), system-ui, sans-serif",
    borderRadius: "0.75rem",
  },
  elements: {
    cardBox: "shadow-none",
    card: "bg-white/[0.045] backdrop-blur-xl border border-white/10 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.09)]",
    headerTitle: "text-white font-medium tracking-tight",
    headerSubtitle: "text-white/60",
    socialButtonsBlockButton: "bg-white/[0.06] border border-white/15 text-white hover:bg-white/[0.12]",
    socialButtonsBlockButtonText: "text-white",
    dividerLine: "bg-white/10",
    dividerText: "text-white/50",
    formFieldLabel: "text-white/80",
    formFieldInput: "bg-white/[0.06] border-white/15 text-white placeholder:text-white/40",
    formButtonPrimary: "bg-white text-black hover:bg-white/85 shadow-none",
    footer: "bg-transparent border-t border-white/10",
    footerActionText: "text-white/60",
    footerActionLink: "text-white hover:text-white/80 underline underline-offset-2",
    userButtonPopoverCard: "bg-[#141414]/95 backdrop-blur-xl border border-white/10 text-white",
    userButtonPopoverActionButton: "text-white/80 hover:bg-white/[0.08] hover:text-white",
    userButtonPopoverActionButtonText: "text-white/80",
    userButtonPopoverFooter: "hidden",
  },
};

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
      appearance={CLERK_APPEARANCE}
      signInUrl={APP_SIGN_IN_URL}
      signInFallbackRedirectUrl={APP_HOME}
      signUpFallbackRedirectUrl="/onboarding"
    >
      {page}
    </ClerkProvider>
  ) : page;
}
