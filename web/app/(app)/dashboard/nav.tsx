"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import { Logo } from "@/components/app/logo";
import { Index } from "@/components/app/marks";
import { api, clerkEnabled, usingMock } from "@/lib/api";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";
import { APP_HOME } from "@/lib/app-url";

const LINKS = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/map", label: "Map" },
  { href: "/onboarding", label: "Add building" },
  { href: "/methodology", label: "Methodology" },
];

// Like the landing's index strip: a small "[01]" in front of each destination instead of an icon.
const item = "flex shrink-0 items-baseline gap-3 rounded-full px-3 py-2 text-sm outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50";

/** Sidebar on desktop, a scrolling top bar on phones. */
export function DashboardNav() {
  const path = usePathname();
  const { data } = useLoad(() => api.businesses(), "nav");
  return (
    <aside className="flex shrink-0 flex-col border-b border-white/10 md:w-60 md:border-r md:border-b-0">
      <div className="flex h-16 items-center gap-2 px-5">
        <Link href={APP_HOME} className="flex items-center gap-2 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <Logo className="size-6 text-foreground" />
          <span className="text-lg font-semibold tracking-tight">Ac0rn</span>
        </Link>
        {usingMock && <span className="ml-auto rounded-full border border-white/20 px-2 py-0.5 font-mono text-[11px] text-white/60">Browser-only demo</span>}
        {clerkEnabled && <div className="ml-auto md:hidden"><UserButton /></div>}
      </div>
      <nav aria-label="Dashboard" className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-1 md:flex-col md:overflow-visible md:pb-4">
        {LINKS.map((l, i) => {
          const on = path === l.href;
          return (
            <Link key={l.href} href={l.href} aria-current={on ? "page" : undefined} className={cn(item, on ? "bg-white/10 text-white" : "text-white/60 hover:text-white")}>
              <Index n={i + 1} className={on ? "text-white/60" : undefined} />
              {l.label}
            </Link>
          );
        })}
        {!!data?.length && (
          <div className="hidden md:block">
            <p className="mt-8 flex items-center gap-3 px-3 pb-2 font-mono text-[11px] text-white/40">
              Buildings <span aria-hidden className="h-px flex-1 bg-white/10" />
            </p>
            {data.map((b) => (
              <Link key={b.id} href={`/b/${b.id}`} aria-current={path === `/b/${b.id}` ? "page" : undefined} className={cn(item, "text-white/60 hover:text-white")}>
                <span aria-hidden className="size-1.5 shrink-0 translate-y-[-2px] rounded-full bg-white/35" />
                <span className="truncate">{b.name}</span>
              </Link>
            ))}
          </div>
        )}
      </nav>
      {clerkEnabled && (
        <div className="hidden items-center gap-3 border-t border-white/10 px-5 py-4 text-sm text-muted-foreground md:flex">
          <UserButton showName />
        </div>
      )}
    </aside>
  );
}
