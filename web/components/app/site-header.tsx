import Link from "next/link";
import { clerkEnabled, usingMock } from "@/lib/api";
import { AuthButtons } from "./auth-buttons";
import { Logo } from "./logo";
import { buttonVariants } from "@/components/ui/button";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 rounded-md font-semibold tracking-tight focus-visible:ring-3 focus-visible:ring-ring/50 outline-none">
          <Logo className="size-6 text-primary" />
          <span className="text-lg font-semibold tracking-tight">ac0rn</span>
        </Link>
        {usingMock && (
          <span className="hidden rounded-full border border-dashed border-accent-foreground/40 px-2 py-0.5 text-xs text-accent-foreground sm:inline" title="NEXT_PUBLIC_API_URL is not set, so data lives in this browser only.">
            Demo data
          </span>
        )}
        <nav aria-label="Main" className="ml-auto flex items-center gap-1 text-sm">
          <Link href="/methodology" className={buttonVariants({ variant: "ghost", size: "sm" })}>Methodology</Link>
          <Link href="/onboarding" className={buttonVariants({ size: "sm" })}>Add your building</Link>
          {clerkEnabled ? <AuthButtons /> : <Link href="/dashboard" className={buttonVariants({ variant: "ghost", size: "sm" })}>Dashboard</Link>}
        </nav>
      </div>
    </header>
  );
}
