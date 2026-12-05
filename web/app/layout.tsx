import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { Fraunces, Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { SiteHeader } from "@/components/app/site-header";
import { clerkEnabled } from "@/lib/api";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], axes: ["opsz", "SOFT"] });

export const metadata: Metadata = {
  title: { default: "ac0rn · Oakville business carbon", template: "%s · ac0rn" },
  description: "Track, map and cut business carbon emissions in Oakville.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const page = (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground">
        Skip to content
      </a>
      <SiteHeader />
      <div id="main" className="flex flex-1 flex-col">{children}</div>
      <footer className="border-t border-border/70 text-xs text-muted-foreground">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 sm:flex-row sm:justify-between sm:px-6">
          <p>
            Factors: Environment and Climate Change Canada. Buildings: Town of Oakville Open Data. Benchmarks: Ontario EWRB (OGL–Ontario).
          </p>
          <p>
            <Link href="/methodology" className="underline underline-offset-2">How we calculate</Link> ·{" "}
            <Link href="/privacy" className="underline underline-offset-2">Privacy &amp; cookies</Link> ·{" "}
            <Link href="/terms" className="underline underline-offset-2">Terms</Link> · MIT ·{" "}
            <a href="https://github.com/sickpancake/ac0rn" className="underline underline-offset-2">Source</a>
          </p>
        </div>
      </footer>
    </>
  );
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{clerkEnabled ? (
          // Shows Privacy and Terms links inside Clerk's sign-in / sign-up modal.
          <ClerkProvider appearance={{ options: { privacyPageUrl: "/privacy", termsPageUrl: "/terms" } }}>{page}</ClerkProvider>
        ) : page}</body>
    </html>
  );
}
