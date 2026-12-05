"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ArrowUpRight, Building2, Factory, PiggyBank, Scissors } from "lucide-react";
import { CategoryBars, ScopeSplit } from "@/components/app/charts";
import { ErrorState } from "@/components/app/error-state";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { clerkEnabled } from "@/lib/api";
import { CATEGORIES, MODE_LABEL, fmt, fmtCad, fmtT } from "@/lib/categories";
import type { Category, Footprint, Scope } from "@/lib/contracts";
import { nextStep } from "@/lib/funnel";
import { type Entry, PortfolioMap, useBuildings, usePortfolio } from "./portfolio";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const SERIES = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-5)", "var(--chart-4)"];

export default function Overview() {
  const router = useRouter();
  const base = useBuildings();
  const empty = base.data && !base.data.rows.length;
  // Funnel: an account with no building goes straight to adding one.
  useEffect(() => {
    if (empty) router.replace("/onboarding");
  }, [empty, router]);

  if (base.error) return <Page><ErrorState error={base.error} onRetry={base.reload} title="Couldn't load your buildings" /></Page>;
  if (!base.data || empty) return <Page><Loading /></Page>;
  return <Loaded rows={base.data.rows} years={base.data.years} />;
}

function Page({ children, actions }: { children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <main className="flex flex-col gap-6 p-4 sm:p-6 lg:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="mt-1 text-2xl font-medium sm:text-3xl">{clerkEnabled ? <Greeting /> : "Welcome back"}</h1>
        </div>
        {actions}
      </header>
      {children}
    </main>
  );
}

function Greeting() {
  const { user } = useUser();
  return <>Welcome back{user?.firstName ? `, ${user.firstName}` : ""}</>;
}

function Loading() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-32" />)}</div>
      <Skeleton className="h-80" />
      <div className="grid gap-6 lg:grid-cols-2"><Skeleton className="h-72" /><Skeleton className="h-72" /></div>
    </div>
  );
}

/** Sum every building's footprint into one portfolio footprint, so the per-building charts can draw it. */
function combine(entries: Entry[], year: number): Footprint {
  const scope = { "1": 0, "2": 0, "3": 0 };
  const cats = new globalThis.Map<Category, { scope: Scope; t: number }>();
  const months = new globalThis.Map<string, number>();
  for (const { fp } of entries) {
    if (!fp) continue;
    for (const s of ["1", "2", "3"] as const) scope[s] += fp.by_scope[s];
    for (const c of fp.by_category) cats.set(c.category, { scope: c.scope, t: (cats.get(c.category)?.t ?? 0) + c.t });
    for (const m of fp.by_month) months.set(m.month, (months.get(m.month) ?? 0) + m.t);
  }
  return {
    year,
    total_t: scope["1"] + scope["2"] + scope["3"],
    by_scope: scope,
    by_category: [...cats].map(([category, v]) => ({ category, ...v })).sort((a, b) => b.t - a.t),
    by_month: [...months].sort().map(([month, t]) => ({ month, t })),
    intensity_kg_m2: null,
    factors_used: [],
  };
}

function Loaded({ rows, years }: { rows: { b: Entry["b"]; acts: Entry["acts"] }[]; years: number[] }) {
  const [year, setYear] = useState(years[0] ?? new Date().getFullYear() - 1);
  const p = usePortfolio(rows, year);

  const picker = years.length > 1 && (
    <label className="flex items-center gap-2 text-sm text-muted-foreground">
      Year
      <NativeSelect size="sm" value={year} onChange={(e) => setYear(Number(e.target.value))}>
        {years.map((y) => <NativeSelectOption key={y} value={y}>{y}</NativeSelectOption>)}
      </NativeSelect>
    </label>
  );

  if (p.error) return <Page actions={picker}><ErrorState error={p.error} onRetry={p.reload} title="Couldn't calculate your footprint" /></Page>;
  if (!p.data) return <Page actions={picker}><Loading /></Page>;

  const entries = p.data;
  const all = combine(entries, year);
  const actions = entries.flatMap((e) => e.actions.map((a) => ({ ...a, building: e.b }))).sort((x, y) => x.cost_per_tonne_cad - y.cost_per_tonne_cad);
  const saving = actions.filter((a) => a.annual_savings_cad > 0);
  const savings = saving.reduce((s, a) => s + a.annual_savings_cad, 0);
  const cut = actions.filter((a) => a.payback_years != null && a.payback_years <= 10).reduce((s, a) => s + a.reduction_t_per_year, 0);
  const tracked = entries.filter((e) => e.fp).length;
  const area = entries.reduce((s, e) => s + e.b.floor_area_m2, 0);

  const stats = [
    { label: `Emitted in ${year}`, value: fmtT(all.total_t), unit: "t CO₂e", hint: `${fmt(all.by_month.length)} months of data`, icon: Factory },
    { label: "Buildings", value: fmt(entries.length), unit: "", hint: `${tracked} with ${year} data, ${fmt(area)} m² in total`, icon: Building2 },
    { label: "Could save", value: fmtCad(savings), unit: "/ yr", hint: `${saving.length} actions that pay for themselves`, icon: PiggyBank },
    { label: "Could cut", value: fmtT(cut), unit: "t / yr", hint: all.total_t ? `${fmt((cut / all.total_t) * 100)}% with paybacks under 10 years` : "Add bills to rank actions", icon: Scissors },
  ];

  return (
    <Page actions={picker}>
      <FunnelPrompt rows={rows} />
      <section aria-label="Summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} size="sm">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="font-sans text-xs font-medium text-muted-foreground">{s.label}</CardTitle>
              <s.icon aria-hidden className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="tabular text-3xl font-semibold tracking-tight">
                {s.value} {s.unit && <span className="text-sm font-normal text-muted-foreground">{s.unit}</span>}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{s.hint}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Emissions by month</CardTitle>
          <CardDescription>Tonnes CO₂e in {year}, stacked by building</CardDescription>
        </CardHeader>
        <CardContent>
          {all.by_month.length ? <MonthlyStack entries={entries} year={year} /> : <p className="text-sm text-muted-foreground">No bills entered for {year} yet.</p>}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Your buildings</CardTitle>
            <CardDescription>Share of the portfolio&apos;s {year} emissions</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            {[...entries].sort((x, y) => (y.fp?.total_t ?? -1) - (x.fp?.total_t ?? -1)).map((e) => {
              const share = all.total_t && e.fp ? (e.fp.total_t / all.total_t) * 100 : 0;
              return (
                <Link key={e.b.id} href={`/b/${e.b.id}`} className="group -m-2 flex flex-col gap-2 rounded-lg p-2 outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="truncate font-sans text-sm font-medium tracking-normal">{e.b.name}</h3>
                    <Badge variant={e.b.mode === "large_property" ? "default" : "outline"}>{MODE_LABEL[e.b.mode]}</Badge>
                  </div>
                  <div className="flex items-center gap-3">
                    <Progress value={share} aria-label={`${e.b.name} share of emissions`} className="flex-1" />
                    <span className="w-10 shrink-0 text-right tabular text-xs text-muted-foreground">{fmt(share)}%</span>
                  </div>
                  <p className="flex justify-between text-xs text-muted-foreground">
                    <span>{e.fp ? `${fmtT(e.fp.total_t)} t CO₂e` : `No ${year} data yet`}{e.bench ? `, more than ${fmt(e.bench.percentile)}% of similar buildings` : ""}</span>
                    <ArrowUpRight className="size-3.5 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
                  </p>
                </Link>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Cheapest cuts across your buildings</CardTitle>
            <CardDescription>Ranked by dollars per tonne. Negative means it saves money.</CardDescription>
          </CardHeader>
          <CardContent>
            {actions.length ? (
              <ol className="flex flex-col divide-y">
                {actions.slice(0, 6).map((a, i) => (
                  <li key={`${a.building.id}/${a.id}`} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                    <span className="mt-0.5 tabular text-xs text-muted-foreground">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-snug font-medium">{a.title}</p>
                      <p className="text-xs text-muted-foreground">{a.building.name}, cuts {fmtT(a.reduction_t_per_year)} t a year</p>
                    </div>
                    <span className={`shrink-0 tabular text-xs ${a.cost_per_tonne_cad < 0 ? "text-moss" : "text-ember"}`}>{fmtCad(a.cost_per_tonne_cad)}/t</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-muted-foreground">Add more categories of data to unlock ranked actions.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="overflow-hidden p-0 lg:col-span-2">
          <div className="relative h-80 lg:h-full lg:min-h-96">
            <PortfolioMap entries={entries} className="absolute inset-0 size-full" />
            <Link href="/dashboard/map" className="glass absolute top-3 left-[4.25rem] inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
              Open full map <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
          </div>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Where it comes from</CardTitle>
            <CardDescription>{fmtT(all.total_t)} t CO₂e across all buildings</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-8">
            <ScopeSplit fp={all} />
            <CategoryBars fp={all} />
          </CardContent>
        </Card>
      </div>

      <RecentActivity entries={entries} />
    </Page>
  );
}

/** Funnel: say what is left to do. Sample buildings alone, or a building with no bills, are not a finished account. */
function FunnelPrompt({ rows }: { rows: { b: Entry["b"]; acts: Entry["acts"] }[] }) {
  const next = nextStep(rows);
  if (next.kind === "ready") return null;
  const add = next.kind === "add_building";
  return (
    <Card size="sm" role="region" aria-label="Next step">
      <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-medium">{add ? "This is sample data" : `Finish setting up ${next.business.name}`}</p>
          <p className="text-muted-foreground">
            {add ? "Add your own building to see your real number, your peers and your cheapest cuts." : "Add one hydro or gas bill to get its footprint and ranked actions."}
          </p>
        </div>
        <Link href={next.href} className={`${buttonVariants()} shrink-0`}>{add ? "Add your building" : "Add your first bill"}</Link>
      </CardContent>
    </Card>
  );
}

function MonthlyStack({ entries, year }: { entries: Entry[]; year: number }) {
  const shown = entries.filter((e) => e.fp);
  const config = Object.fromEntries(shown.map((e, i) => [`b${i}`, { label: e.b.name, color: SERIES[i % SERIES.length] }])) satisfies ChartConfig;
  const data = MONTHS.map((label, m) => {
    const key = `${year}-${String(m + 1).padStart(2, "0")}`;
    return Object.fromEntries([["label", label], ...shown.map((e, i) => [`b${i}`, e.fp!.by_month.find((x) => x.month === key)?.t ?? 0])]);
  });
  return (
    <ChartContainer config={config} className="aspect-auto h-72 w-full" role="img" aria-label={`Monthly emissions in ${year} for ${shown.length} buildings`}>
      <AreaChart data={data} margin={{ left: -8, right: 4, top: 8 }} accessibilityLayer>
        <defs>
          {shown.map((_, i) => (
            <linearGradient key={i} id={`fill-b${i}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={`var(--color-b${i})`} stopOpacity={0.45} />
              <stop offset="100%" stopColor={`var(--color-b${i})`} stopOpacity={0.04} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis tickLine={false} axisLine={false} width={44} tickFormatter={(v: number) => fmt(v, 1)} />
        <ChartTooltip content={<ChartTooltipContent formatter={(v, name) => `${config[name as keyof typeof config]?.label}: ${fmtT(Number(v))} t`} />} />
        <ChartLegend content={<ChartLegendContent />} />
        {shown.map((_, i) => (
          <Area key={i} dataKey={`b${i}`} type="monotone" stackId="1" stroke={`var(--color-b${i})`} fill={`url(#fill-b${i})`} strokeWidth={2} />
        ))}
      </AreaChart>
    </ChartContainer>
  );
}

function RecentActivity({ entries }: { entries: Entry[] }) {
  const recent = entries
    .flatMap((e) => e.acts.map((a) => ({ ...a, building: e.b })))
    .sort((x, y) => y.period_end.localeCompare(x.period_end))
    .slice(0, 6);
  if (!recent.length) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Latest bills</CardTitle>
        <CardDescription>The newest data across your buildings</CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="grid gap-x-8 gap-y-4 md:grid-cols-2">
          {recent.map((a) => (
            <li key={`${a.building.id}/${a.id}`} className="flex items-start gap-3">
              <span className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: `var(--chart-${a.scope})` }} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-sm leading-snug">
                  <span className="font-medium">{CATEGORIES[a.category]?.label ?? a.category}</span>{" "}
                  <span className="text-muted-foreground">· {fmt(a.quantity)} {a.unit} at {a.building.name}</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {fmtT(a.kg_co2e / 1000)} t CO₂e, {a.period_start} to {a.period_end}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
