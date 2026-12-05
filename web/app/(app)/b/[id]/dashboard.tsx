"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight, CalendarClock, CheckCircle2, Circle, ExternalLink, PiggyBank, Sprout } from "lucide-react";
import { BenchmarkGauge, CategoryBars, MaccChart, MonthlyChart, ProjectionChart, ScopeSplit } from "@/components/app/charts";
import { BusinessHeader } from "@/components/app/business-header";
import { ErrorState } from "@/components/app/error-state";
import { Map } from "@/components/app/map";
import { PageSkeleton } from "@/components/app/page-skeleton";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { CATEGORIES, fmt, fmtCad, fmtT } from "@/lib/categories";
import type { Action, Business, Footprint } from "@/lib/contracts";
import { useLoad } from "@/lib/use-load";

export function Dashboard() {
  const { id } = useParams<{ id: string }>();
  const base = useLoad(() => Promise.all([api.business(id), api.activities(id)]), id);
  if (base.error) return <Shell><ErrorState error={base.error} onRetry={base.reload} title="Couldn't load this business" /></Shell>;
  if (!base.data) return <PageSkeleton />;
  const [b, acts] = base.data;
  const years = [...new Set(acts.map((a) => Number(a.period_start.slice(0, 4))))].sort((x, y) => y - x);
  return <Loaded b={b} years={years} />;
}

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto w-full max-w-6xl space-y-8 px-4 py-10 sm:px-6">{children}</main>;
}

function Loaded({ b, years }: { b: Business; years: number[] }) {
  const [year, setYear] = useState(years[0] ?? new Date().getFullYear() - 1);
  const fp = useLoad(() => api.footprint(b.id, year), `${b.id}/${year}`);
  const rest = useLoad(() => Promise.allSettled([api.actions(b.id, year), api.benchmark(b.id, year), api.projection(b.id, year)]), `${b.id}/${year}`);
  const [actions, bench, proj] = rest.data ?? [];

  const yearPicker = years.length > 1 && (
    <div className="flex items-center gap-2">
      <Label htmlFor="year" className="text-sm text-muted-foreground">Year</Label>
      <NativeSelect id="year" size="sm" value={year} onChange={(e) => setYear(Number(e.target.value))}>
        {years.map((y) => <NativeSelectOption key={y} value={y}>{y}</NativeSelectOption>)}
      </NativeSelect>
    </div>
  );

  if (!years.length)
    return (
      <Shell>
        <BusinessHeader b={b} current="dashboard" />
        <Card className="items-start p-8">
          <Sprout className="size-8 text-moss" aria-hidden />
          <h2 className="text-2xl font-medium">No data yet</h2>
          <p className="max-w-lg text-muted-foreground">Add one hydro or gas bill and your footprint, peer ranking and action plan appear here.</p>
          <Link href={`/b/${b.id}/data`} className={buttonVariants()}>Add your first bill <ArrowRight aria-hidden /></Link>
        </Card>
      </Shell>
    );

  const acts = actions?.status === "fulfilled" ? actions.value : null;
  const large = b.mode === "large_property";

  return (
    <Shell>
      <BusinessHeader b={b} current="dashboard">{yearPicker}</BusinessHeader>
      {fp.error && <ErrorState error={fp.error} onRetry={fp.reload} title="Couldn't calculate your footprint" />}
      {!fp.data && !fp.error && <Skeleton className="h-48" />}
      {fp.data && (
        <>
          {large ? <LargeLead b={b} fp={fp.data} bench={bench} /> : <SmallLead fp={fp.data} actions={acts} />}

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Scope 1, 2 and 3</CardTitle>
                <CardDescription>{fmtT(fp.data.total_t)} tonnes CO₂e in {fp.data.year}</CardDescription>
              </CardHeader>
              <CardContent><ScopeSplit fp={fp.data} /></CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Peer benchmark</CardTitle>
                <CardDescription>Scope 1 + 2 per m², against similar buildings</CardDescription>
              </CardHeader>
              <CardContent>
                {!bench ? <Skeleton className="h-16" /> : bench.status === "rejected" ? (
                  <p className="text-sm text-destructive">{(bench.reason as Error).message}</p>
                ) : (
                  <>
                    <BenchmarkGauge percentile={bench.value.percentile} />
                    <p className="mt-4 text-sm">
                      You emit more than <strong>{fmt(bench.value.percentile)}%</strong> of {bench.value.peer_count ? `${fmt(bench.value.peer_count)} ` : ""}
                      {bench.value.property_type.replaceAll("_", " ")} peers. You: <span className="font-mono">{fmt(bench.value.intensity_kg_m2, 1)}</span> kg/m², median{" "}
                      <span className="font-mono">{fmt(bench.value.peer_median_kg_m2, 1)}</span>.
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">Source: {bench.value.source}</p>
                  </>
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Month by month</CardTitle>
                <CardDescription>Tonnes CO₂e, all scopes</CardDescription>
              </CardHeader>
              <CardContent><MonthlyChart fp={fp.data} /></CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Where it comes from</CardTitle>
              </CardHeader>
              <CardContent><CategoryBars fp={fp.data} /></CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-xl">Your action plan</CardTitle>
              <CardDescription>
                Ranked by cost per tonne. Green bars save money, orange bars cost money; wider bars cut more carbon.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!actions ? <Skeleton className="h-64" /> : actions.status === "rejected" ? (
                <ErrorState error={actions.reason as Error} onRetry={rest.reload} title="Couldn't rank actions" />
              ) : actions.value.length === 0 ? (
                <p className="text-sm text-muted-foreground">Add more categories of data to unlock actions.</p>
              ) : (
                <>
                  <MaccChart actions={actions.value} />
                  <ActionTable actions={actions.value} />
                </>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>2030 and 2050</CardTitle>
                <CardDescription>{proj?.status === "fulfilled" ? proj.value.target_label : "Your path against Canada's targets"}</CardDescription>
              </CardHeader>
              <CardContent>
                {!proj ? <Skeleton className="h-64" /> : proj.status === "rejected" ? (
                  <p className="text-sm text-destructive">{(proj.reason as Error).message}</p>
                ) : (
                  <ProjectionChart p={proj.value} />
                )}
              </CardContent>
            </Card>
            <Card className="overflow-hidden p-0">
              <div className="relative h-full min-h-72">
                <Map
                  className="absolute inset-0 size-full"
                  selectedId={b.building_id}
                  overrides={b.building_id ? { [b.building_id]: { co2_t: fp.data.total_t } } : undefined}
                  flyTo={b.lng != null && b.lat != null ? { lng: b.lng, lat: b.lat, zoom: 16 } : null}
                />
                <p className="absolute bottom-2 left-2 rounded bg-card/90 px-2 py-1 text-xs">Your building, with your real number</p>
              </div>
            </Card>
          </div>

          <FactorsUsed fp={fp.data} />
        </>
      )}
    </Shell>
  );
}

function Stat({ label, value, unit, sub }: { label: string; value: string; unit?: string; sub?: React.ReactNode }) {
  return (
    <div className="rounded-xl border bg-card p-5">
      <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className="mt-2 font-mono text-4xl font-semibold tracking-tight tabular">
        {value} {unit && <span className="text-base font-normal text-muted-foreground">{unit}</span>}
      </p>
      {sub && <p className="mt-1 text-sm text-muted-foreground">{sub}</p>}
    </div>
  );
}

function SmallLead({ fp, actions }: { fp: Footprint; actions: Action[] | null }) {
  const top3 = actions?.slice(0, 3) ?? [];
  const saved = top3.reduce((s, a) => s + Math.max(0, a.annual_savings_cad), 0);
  const cut = top3.reduce((s, a) => s + a.reduction_t_per_year, 0);
  return (
    <section aria-label="Summary" className="grid gap-4 md:grid-cols-[1fr_1fr_1.4fr]">
      <Stat label={`Emitted in ${fp.year}`} value={fmtT(fp.total_t)} unit="t CO₂e" sub={fp.intensity_kg_m2 != null ? `${fmt(fp.intensity_kg_m2, 1)} kg/m² from fuel and electricity` : "All scopes"} />
      <Stat label="You could save" value={actions ? fmtCad(saved) : "…"} unit="/ yr" sub={actions ? `and cut ${fmtT(cut)} t with the top 3 actions` : "Ranking actions…"} />
      <div className="rounded-xl border bg-card p-5">
        <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-muted-foreground">
          <PiggyBank className="size-4" aria-hidden /> Cheapest 3 actions
        </p>
        <ol className="mt-3 space-y-2">
          {top3.map((a, i) => (
            <li key={a.id} className="flex items-baseline justify-between gap-3 text-sm">
              <span><span className="font-mono text-muted-foreground">{i + 1}.</span> {a.title}</span>
              <span className={`shrink-0 font-mono text-xs ${a.cost_per_tonne_cad < 0 ? "text-moss" : "text-ember"}`}>{fmtCad(a.cost_per_tonne_cad)}/t</span>
            </li>
          ))}
          {actions && !top3.length && <li className="text-sm text-muted-foreground">Add more data to unlock actions.</li>}
        </ol>
      </div>
    </section>
  );
}

function nextJuly1(now: Date) {
  const y = now.getMonth() > 6 || (now.getMonth() === 6 && now.getDate() > 1) ? now.getFullYear() + 1 : now.getFullYear();
  return new Date(y, 6, 1);
}

function LargeLead({ b, fp, bench }: { b: Business; fp: Footprint; bench?: PromiseSettledResult<{ peer_median_kg_m2: number }> }) {
  const [now] = useState(() => new Date());
  const due = nextJuly1(now);
  const days = Math.ceil((due.getTime() - now.getTime()) / 86_400_000);
  const months = fp.by_month.length;
  const median = bench?.status === "fulfilled" ? bench.value.peer_median_kg_m2 : null;
  const steps = [
    { done: true, text: "Building identified and floor area confirmed" },
    { done: months >= 12, text: `12 months of energy data (${months} of 12 entered for ${fp.year})` },
    { done: false, text: "Create or link your ENERGY STAR Portfolio Manager property" },
    { done: false, text: "Submit through Portfolio Manager to Ontario's EWRB" },
  ];
  return (
    <section aria-label="Summary" className="grid gap-4 md:grid-cols-[1fr_1fr_1.4fr]">
      <Stat
        label={`Intensity ${fp.year}`}
        value={fp.intensity_kg_m2 != null ? fmt(fp.intensity_kg_m2, 1) : "—"}
        unit="kg CO₂e/m²"
        sub={median != null ? `Peer median ${fmt(median, 1)} kg/m² (scope 1 + 2)` : "Scope 1 + 2 per m² of floor area"}
      />
      <Stat label={`Total ${fp.year}`} value={fmtT(fp.total_t)} unit="t CO₂e" sub={`${fmt(b.floor_area_m2)} m² · all scopes`} />
      <div className="rounded-xl border-2 border-ember/50 bg-card p-5">
        <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-ember">
          <CalendarClock className="size-4" aria-hidden /> Ontario EWRB report due
        </p>
        <p className="mt-2 text-lg font-medium">
          July 1, {due.getFullYear()} <span className="text-sm font-normal text-muted-foreground">· {days} days</span>
        </p>
        <p className="text-xs text-muted-foreground">Buildings 50,000+ sq ft report energy and water yearly (O. Reg. 506/18).</p>
        <ul className="mt-3 space-y-1.5 text-sm">
          {steps.map((s) => (
            <li key={s.text} className="flex items-start gap-2">
              {s.done ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-moss" aria-label="Done" /> : <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-label="To do" />}
              {s.text}
            </li>
          ))}
        </ul>
        <a href="https://www.ontario.ca/page/report-energy-and-water-use-large-buildings" className="mt-3 inline-flex items-center gap-1 text-sm underline underline-offset-2" target="_blank" rel="noreferrer">
          Ontario reporting guide <ExternalLink className="size-3" aria-hidden />
        </a>
      </div>
    </section>
  );
}

function ActionTable({ actions }: { actions: Action[] }) {
  return (
    <div className="mt-6 overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-8">#</TableHead>
            <TableHead>Action</TableHead>
            <TableHead className="text-right">t CO₂e / yr</TableHead>
            <TableHead className="text-right">$ / t</TableHead>
            <TableHead className="text-right">Upfront</TableHead>
            <TableHead className="text-right">Saves / yr</TableHead>
            <TableHead className="text-right">Payback</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {actions.map((a, i) => (
            <TableRow key={a.id} className="align-top">
              <TableCell className="font-mono text-muted-foreground">{i + 1}</TableCell>
              <TableCell className="min-w-64 whitespace-normal">
                <p className="font-medium">{a.title} <span className="text-xs font-normal text-muted-foreground">· Scope {a.scope}</span></p>
                <p className="text-xs text-muted-foreground">{a.description}</p>
                {a.incentives.length > 0 && (
                  <p className="mt-1 flex flex-wrap gap-x-3 text-xs">
                    {a.incentives.map((inc) => (
                      <a key={inc.url} href={inc.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary underline underline-offset-2">
                        {inc.name} <ExternalLink className="size-3" aria-hidden />
                      </a>
                    ))}
                  </p>
                )}
              </TableCell>
              <TableCell className="text-right font-mono tabular">{fmtT(a.reduction_t_per_year)}</TableCell>
              <TableCell className={`text-right font-mono tabular ${a.cost_per_tonne_cad < 0 ? "text-moss" : "text-ember"}`}>{fmtCad(a.cost_per_tonne_cad)}</TableCell>
              <TableCell className="text-right font-mono tabular">{fmtCad(a.upfront_cost_cad)}</TableCell>
              <TableCell className="text-right font-mono tabular">{fmtCad(a.annual_savings_cad)}</TableCell>
              <TableCell className="text-right font-mono tabular">{a.payback_years != null ? `${fmt(a.payback_years, 1)} yrs` : "—"}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function FactorsUsed({ fp }: { fp: Footprint }) {
  const rows = useMemo(() => fp.factors_used, [fp]);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Factors used</CardTitle>
        <CardDescription>
          Every number has a source. <Link href="/methodology" className="underline underline-offset-2">Full methodology</Link>
        </CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Category</TableHead>
              <TableHead className="text-right">Factor</TableHead>
              <TableHead>Source</TableHead>
              <TableHead className="text-right">Year</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r, i) => (
              <TableRow key={i}>
                <TableCell>{CATEGORIES[r.category]?.label ?? r.category}</TableCell>
                <TableCell className="text-right font-mono tabular">{r.factor.toLocaleString("en-CA", { maximumSignificantDigits: 4 })} <span className="text-xs text-muted-foreground">{r.unit}</span></TableCell>
                <TableCell className="min-w-56 whitespace-normal">{r.source}</TableCell>
                <TableCell className="text-right font-mono">{r.year}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
