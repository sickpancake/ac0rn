"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Building2, LayoutDashboard, Map as MapIcon, Plus } from "lucide-react";
import { UserButton } from "@clerk/nextjs";
import { Logo } from "@/components/app/logo";
import { api, clerkEnabled, usingMock } from "@/lib/api";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";
import { APP_HOME } from "@/lib/app-url";

const LINKS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/map", label: "Map", icon: MapIcon },
  { href: "/onboarding", label: "Add building", icon: Plus },
  { href: "/methodology", label: "Methodology", icon: BookOpen },
];

const item = "flex shrink-0 items-center gap-2.5 rounded-md px-3 py-2 text-sm outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50";

/** Sidebar on desktop, a scrolling top bar on phones. */
export function DashboardNav() {
  const path = usePathname();
  const { data } = useLoad(() => api.businesses(), "nav");
  return (
    <aside className="flex shrink-0 flex-col border-b bg-sidebar md:w-60 md:border-r md:border-b-0">
      <div className="flex h-14 items-center gap-2 px-4">
        <Link href={APP_HOME} className="flex items-center gap-2 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <Logo className="size-6 text-foreground" />
          <span className="text-lg font-semibold tracking-tight">Ac0rn</span>
        </Link>
        {usingMock && <span className="ml-auto rounded-full border border-dashed px-2 py-0.5 text-xs text-muted-foreground">Demo data</span>}
        {clerkEnabled && <div className="ml-auto md:hidden"><UserButton /></div>}
      </div>
      <nav aria-label="Dashboard" className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-1 md:flex-col md:overflow-visible md:pb-4">
        {LINKS.map((l) => {
          const on = path === l.href;
          return (
            <Link key={l.href} href={l.href} aria-current={on ? "page" : undefined} className={cn(item, on ? "bg-sidebar-accent text-foreground" : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground")}>
              <l.icon className="size-4" aria-hidden />
              {l.label}
            </Link>
          );
        })}
        {!!data?.length && (
          <div className="hidden md:block">
            <p className="mt-6 px-3 pb-1 text-xs font-medium text-muted-foreground">Buildings</p>
            {data.map((b) => (
              <Link key={b.id} href={`/b/${b.id}`} className={cn(item, "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground")}>
                <Building2 className="size-4" aria-hidden />
                <span className="truncate">{b.name}</span>
              </Link>
            ))}
          </div>
        )}
      </nav>
      {clerkEnabled && (
        <div className="hidden items-center gap-3 border-t px-4 py-3 text-sm text-muted-foreground md:flex">
          <UserButton showName />
        </div>
      )}
    </aside>
  );
}
