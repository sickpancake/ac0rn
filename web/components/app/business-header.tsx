import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { DeleteBuilding } from "./delete-building";
import { PageTitle } from "./marks";
import { BUSINESS_TYPES, M2_TO_SQFT, MODE_LABEL, fmt } from "@/lib/categories";
import type { Business } from "@/lib/contracts";
import { cn } from "@/lib/utils";

export function BusinessHeader({ b, current, children }: { b: Business; current: "dashboard" | "data"; children?: React.ReactNode }) {
  const tab = (href: string, label: string, on: boolean) => (
    <Link
      href={href}
      aria-current={on ? "page" : undefined}
      className={cn("rounded-full px-4 py-1.5 text-sm outline-none transition focus-visible:ring-3 focus-visible:ring-ring/50", on ? "bg-white text-black" : "text-white/60 hover:text-white")}
    >
      {label}
    </Link>
  );
  return (
    <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
      <div>
        <Link href="/dashboard" className="font-mono text-[11px] text-white/40 transition hover:text-white">← All buildings</Link>
        <PageTitle className="mt-4" sub={<>{BUSINESS_TYPES[b.business_type]}, {fmt(b.floor_area_m2)} m².</>}>{b.name}</PageTitle>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Badge variant={b.mode === "large_property" ? "default" : "outline"}>{MODE_LABEL[b.mode]}</Badge>
          <span className="font-mono text-[11px] text-white/40">{fmt(b.floor_area_m2 * M2_TO_SQFT)} sq ft</span>
          <DeleteBuilding b={b} />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <nav aria-label="Business" className="flex gap-1 rounded-full border border-white/15 p-1">
          {tab(`/b/${b.id}`, "Dashboard", current === "dashboard")}
          {tab(`/b/${b.id}/data`, "Add data", current === "data")}
        </nav>
        {children}
      </div>
    </div>
  );
}
