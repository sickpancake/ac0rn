import Link from "next/link";
import { clerkEnabled, usingMock } from "@/lib/api";
import { APP_HOME } from "@/lib/app-url";
import { AuthButtons } from "./auth-buttons";
import { Logo } from "./logo";
import { StartButton } from "./start-button";
import { buttonVariants } from "@/components/ui/button";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-black/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-8">
        <Link href={APP_HOME} className="flex items-center gap-2 rounded-md font-semibold tracking-tight focus-visible:ring-3 focus-visible:ring-ring/50 outline-none">
          <Logo className="size-6 text-primary" />
          <span className="font-[family-name:var(--font-host-grotesk)] text-lg font-semibold tracking-tight">Ac0rn</span>
        </Link>
        {usingMock && (
          <span className="hidden rounded-full border border-white/20 px-2 py-0.5 font-mono text-[11px] text-white/60 sm:inline" title="NEXT_PUBLIC_API_URL is not set, so data lives in this browser only.">
            Demo data
          </span>
        )}
        <nav aria-label="Main" className="ml-auto flex items-center gap-1 text-sm">
          <Link href="/methodology" className={buttonVariants({ variant: "ghost", size: "sm" })}>Methodology</Link>
          <StartButton />
          {clerkEnabled ? <AuthButtons /> : <Link href="/dashboard" className={buttonVariants({ variant: "ghost", size: "sm" })}>Dashboard</Link>}
        </nav>
      </div>
    </header>
  );
}
