"use client";
import { ExternalLink } from "lucide-react";
import { ErrorState } from "@/components/app/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CATEGORIES } from "@/lib/categories";
import { loadFactors } from "@/lib/factors";
import { useLoad } from "@/lib/use-load";

export function FactorsTable() {
  const { data, error, reload } = useLoad(loadFactors, "");
  if (error) return <div className="mt-4"><ErrorState error={error} onRetry={reload} title="Couldn't load factors" /></div>;
  if (!data) return <Skeleton className="mt-4 h-64" />;
  return (
    <>
      <p className="mt-2 text-sm text-muted-foreground">{data.rows.length} factors, read live from the {data.from}.</p>
      <div className="mt-4 overflow-x-auto rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Scope</TableHead>
              <TableHead>Category</TableHead>
              <TableHead className="text-right">kg CO₂e per unit</TableHead>
              <TableHead>Source</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.rows.map((r, i) => {
              const spend = "kg_co2e_per_cad" in r;
              const label = spend ? `Spend · ${r.label}` : `${CATEGORIES[r.category]?.label ?? r.category}${r.subcategory ? ` · ${r.subcategory}` : ""}`;
              return (
                <TableRow key={i}>
                  <TableCell className="font-mono">{spend ? 3 : r.scope}</TableCell>
                  <TableCell>{label}</TableCell>
                  <TableCell className="text-right font-mono tabular">
                    {Number(spend ? r.kg_co2e_per_cad : r.kg_co2e_per_unit).toLocaleString("en-CA", { maximumSignificantDigits: 4 })}
                    <span className="text-xs text-muted-foreground"> /{spend ? "CAD" : r.unit}</span>
                  </TableCell>
                  <TableCell className="whitespace-normal text-xs">
                    {r.source_url ? (
                      <a href={r.source_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline underline-offset-2">
                        {r.source} <ExternalLink className="size-3" aria-hidden />
                      </a>
                    ) : r.source}
                    {r.year ? ` (${r.year})` : ""}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
