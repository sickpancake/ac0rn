import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { BUSINESS_TYPES, M2_TO_SQFT, MODE_LABEL, fmt } from "@/lib/categories";
import type { Business } from "@/lib/contracts";
import { cn } from "@/lib/utils";

export function BusinessHeader({ b, current, children }: { b: Business; current: "dashboard" | "data"; children?: React.ReactNode }) {
  const tab = (href: string, label: string, on: boolean) => (
    <Link
      href={href}
      aria-current={on ? "page" : undefined}
      className={cn("rounded-md px-3 py-1.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50", on ? "bg-foreground text-background" : "hover:bg-muted")}
    >
      {label}
    </Link>
  );
  return (
    <div className="flex flex-col gap-4 border-b pb-6 md:flex-row md:items-end md:justify-between">
      <div>
        <Link href="/dashboard" className="text-sm text-muted-foreground underline-offset-2 hover:underline">← All buildings</Link>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Badge className={b.mode === "large_property" ? "bg-ember text-white" : "bg-moss text-white"}>{MODE_LABEL[b.mode]}</Badge>
          <span className="text-sm text-muted-foreground">
            {BUSINESS_TYPES[b.business_type]} · {fmt(b.floor_area_m2)} m² ({fmt(b.floor_area_m2 * M2_TO_SQFT)} sq ft)
          </span>
        </div>
        <h1 className="mt-2 text-3xl font-medium sm:text-4xl">{b.name}</h1>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <nav aria-label="Business" className="flex gap-1 rounded-lg border bg-card p-1">
          {tab(`/b/${b.id}`, "Dashboard", current === "dashboard")}
          {tab(`/b/${b.id}/data`, "Add data", current === "data")}
        </nav>
        {children}
      </div>
    </div>
  );
}
