"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { CategoryBars, ScopeSplit } from "@/components/app/charts";
import { ErrorState } from "@/components/app/error-state";
import { PageTitle, SectionLabel, StatCell, StatRow } from "@/components/app/marks";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { API_URL, clerkEnabled } from "@/lib/api";
import { CATEGORIES, MODE_LABEL, fmt, fmtCad, fmtT } from "@/lib/categories";
import type { Category, Footprint, Scope } from "@/lib/contracts";
import { nextStep } from "@/lib/funnel";
import { PAYBACK_LIMIT_YEARS, axisDigits, bestYear, paysBack } from "@/lib/insights";
import { BrowserRecovery } from "./browser-recovery";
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

function Page({ children, actions, sub }: { children: React.ReactNode; actions?: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-10 px-4 py-8 sm:px-8 lg:py-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <PageTitle sub={sub}>{clerkEnabled ? <Greeting /> : "Welcome back."}</PageTitle>
        {actions}
      </header>
      {clerkEnabled && API_URL && <BrowserRecovery />}
      {children}
    </main>
  );
}

function Greeting() {
  const { user } = useUser();
  return <>Welcome back{user?.firstName ? `, ${user.firstName}` : ""}.</>;
}

function Loading() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-40" />)}</div>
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

const plural = (n: number, one: string, many = `${one}s`) => `${fmt(n)} ${n === 1 ? one : many}`;

function Loaded({ rows, years }: { rows: { b: Entry["b"]; acts: Entry["acts"] }[]; years: number[] }) {
  // Open on the year with the most bills. Opening on the newest year hid a full year of data behind one recent bill.
  const [year, setYear] = useState(() => bestYear(rows.flatMap((r) => r.acts.map((a) => a.period_start)), new Date().getFullYear() - 1));
  const p = usePortfolio(rows, year);
  const [open, setOpen] = useState<"savings" | "cuts" | null>(null);
  const [chart, setChart] = useState<ChartKind>("bars");

  const picker = years.length > 1 && (
    <label className="flex items-center gap-3 font-mono text-[11px] text-white/40">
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
  const cutting = actions.filter(paysBack);
  const cut = cutting.reduce((s, a) => s + a.reduction_t_per_year, 0);
  const tracked = entries.filter((e) => e.fp).length;
  const area = entries.reduce((s, e) => s + e.b.floor_area_m2, 0);
  // The totals are full-year estimates wherever a building has only part of a year of hydro or gas bills.
  const estimated = entries.some((e) => e.fp?.estimate);
  const entered = entries.reduce((s, e) => s + (e.fp ? e.fp.estimate?.entered_t ?? e.fp.total_t : 0), 0);
  const months = all.by_month.filter((m) => m.t > 0).length; // the API lists all twelve months, empty ones as 0
  const otherYears = years.filter((y) => y !== year);

  const stats = [
    {
      label: estimated ? `Estimated for all of ${year}` : `Emitted in ${year}`,
      value: fmtT(all.total_t),
      unit: "t CO₂e",
      note: estimated ? `${fmtT(entered)} t entered so far, from ${plural(months, "month")} of bills` : `${plural(months, "month")} of data`,
      panel: null,
    },
    { label: "Buildings", value: fmt(entries.length), unit: "", note: `${tracked} with ${year} data, ${fmt(area)} m² in total`, panel: null },
    { label: "Could save a year", value: fmtCad(savings), unit: "", note: `Off your yearly bills, from ${plural(saving.length, "action")}`, panel: saving.length ? "savings" as const : null },
    {
      label: "Emissions you could cut a year",
      value: fmtT(cut),
      unit: "t CO₂e",
      note: all.total_t
        ? `${fmt((cut / all.total_t) * 100)}% of your ${fmtT(all.total_t)} t, from ${plural(cutting.length, "action")} that ${cutting.length === 1 ? "pays" : "pay"} back within ${PAYBACK_LIMIT_YEARS} years`
        : "Add bills to rank actions",
      panel: actions.length ? "cuts" as const : null,
    },
  ];

  return (
    <Page actions={picker} sub={`Your ${entries.length === 1 ? "building" : `${fmt(entries.length)} buildings`} in ${year}.`}>
      <FunnelPrompt rows={rows} />
      <StatRow aria-label="Summary" className="sm:grid-cols-2 sm:[&>*:nth-child(2)]:border-t-0 sm:[&>*:nth-child(even)]:border-l xl:grid-cols-4 xl:[&>*]:border-t-0 xl:[&>*+*]:border-l">
        {stats.map((s, i) => (
          <StatCell
            key={s.label} n={i + 1} label={s.label} value={s.value} unit={s.unit} note={s.note}
            toggle={s.panel ? { open: open === s.panel, onToggle: () => setOpen((v) => (v === s.panel ? null : s.panel)), controls: `${s.panel}-breakdown`, hint: "See how" } : undefined}
          />
        ))}
      </StatRow>
      {open === "savings" && saving.length > 0 && <SavingsBreakdown actions={saving} total={savings} />}
      {open === "cuts" && actions.length > 0 && <CutsBreakdown actions={actions} />}
      {(estimated || otherYears.length > 0) && (
        <p className="-mt-4 text-sm text-white/45">
          {estimated && "Where a building has only part of a year of hydro or gas bills, its total is scaled to twelve months; each building's page shows how. "}
          {otherYears.length > 0 && `You also have data for ${otherYears.join(", ")}: switch with the Year menu.`}
        </p>
      )}

      <SectionLabel n={1}>Month by month</SectionLabel>
      <Card>
        <CardHeader className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <CardTitle>Emissions by month</CardTitle>
            <CardDescription>Tonnes CO₂e from the bills entered for {year}, {CHART_KINDS[chart].describes}</CardDescription>
          </div>
          {months > 0 && (
            <div role="group" aria-label="Chart type" className="flex gap-1 rounded-full border border-white/15 p-1">
              {(Object.keys(CHART_KINDS) as ChartKind[]).map((k) => (
                <button
                  key={k} type="button" aria-pressed={chart === k} onClick={() => setChart(k)}
                  className={`rounded-full px-3.5 py-1 text-sm outline-none transition focus-visible:ring-3 focus-visible:ring-ring/50 ${chart === k ? "bg-white text-black" : "text-white/60 hover:text-white"}`}
                >
                  {CHART_KINDS[k].label}
                </button>
              ))}
            </div>
          )}
        </CardHeader>
        <CardContent>
          {months ? <MonthlyStack entries={entries} year={year} kind={chart} /> : <p className="text-sm text-muted-foreground">No bills entered for {year} yet.</p>}
        </CardContent>
      </Card>

      <SectionLabel n={2}>Where to cut</SectionLabel>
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
            <CardTitle>Cheapest ways to cut emissions</CardTitle>
            <CardDescription>Ranked by what each tonne of CO₂e avoided costs you. A negative price means the action saves money.</CardDescription>
          </CardHeader>
          <CardContent>
            {actions.length ? (
              <ol className="flex flex-col divide-y">
                {actions.slice(0, 6).map((a, i) => (
                  <li key={`${a.building.id}/${a.id}`} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                    <span className="mt-0.5 tabular text-xs text-muted-foreground">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-snug font-medium">{a.title}</p>
                      <p className="text-xs text-muted-foreground">{a.building.name}, cuts {fmtT(a.reduction_t_per_year)} t CO₂e a year</p>
                    </div>
                    <span className={`shrink-0 tabular text-xs ${a.cost_per_tonne_cad < 0 ? "text-moss" : "text-ember"}`}>{fmtCad(a.cost_per_tonne_cad)} a tonne</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-muted-foreground">Add more categories of data to unlock ranked actions.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <SectionLabel n={3}>On the map</SectionLabel>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="overflow-hidden p-0 lg:col-span-2">
          <div className="relative h-80 lg:h-full lg:min-h-96">
            <PortfolioMap entries={entries} className="absolute inset-0 size-full" />
            <Link href="/dashboard/map" className="glass absolute top-3 left-[4.25rem] inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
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

      <SectionLabel n={4}>Latest bills</SectionLabel>
      <RecentActivity entries={entries} />
    </Page>
  );
}

type Ranked = Entry["actions"][number] & { building: Entry["b"] };

const SMALL = "ml-1.5 text-xs tracking-normal text-white/40";
const PANEL = "-mt-4 rounded-2xl bg-card p-5 ring-1 ring-white/10 sm:p-6";

const SHOWN = 5;
const LINK = "text-white underline decoration-white/30 underline-offset-4 hover:decoration-white";

/** "pays back in 2.8 years", "no upfront cost" or "never pays back": the one fact that decides whether to do it. */
function payback(a: Ranked) {
  if (a.upfront_cost_cad <= 0) return "no upfront cost";
  return a.payback_years != null ? `pays back in ${fmt(a.payback_years, 1)} years` : "never pays back";
}

/**
 * A short, scannable list: one line per action with a bar for its share, the biggest five first and the rest behind
 * "Show all". Clicking a row opens its details (cost, effect on bills and emissions, first step).
 */
function ActionRows({ actions, value, figure }: { actions: Ranked[]; value: (a: Ranked) => number; figure: (a: Ranked) => React.ReactNode }) {
  const [all, setAll] = useState(false);
  const max = Math.max(1e-9, ...actions.map(value));
  const shown = all ? actions : actions.slice(0, SHOWN);
  return (
    <>
      <ol className="mt-5 divide-y divide-white/10 border-y border-white/10">
        {shown.map((a, i) => (
          <li key={`${a.building.id}/${a.id}`}>
            <details className="group">
              <summary className="grid cursor-pointer list-none grid-cols-[auto_1fr_auto] items-center gap-x-4 rounded-lg py-3 outline-none hover:bg-white/[0.03] focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
                <span aria-hidden className="font-mono text-[11px] text-white/35">[{String(i + 1).padStart(2, "0")}]</span>
                <span className="min-w-0">
                  <span className="block truncate font-medium">{a.title}</span>
                  <span className="block truncate text-sm text-white/50">{a.building.name}, {payback(a)}</span>
                  <span aria-hidden className="mt-2 block h-1 rounded-full bg-white/10">
                    <span className="block h-full rounded-full bg-white/70" style={{ width: `${Math.max(1, (value(a) / max) * 100)}%` }} />
                  </span>
                </span>
                <span className="flex items-center gap-3">
                  <span className="text-xl leading-none font-light tracking-[-0.03em] tabular-nums">{figure(a)}</span>
                  <ChevronDown className="size-4 text-white/40 transition-transform group-open:rotate-180" aria-hidden />
                </span>
              </summary>
              <div className="pb-4 pl-[2.6rem]">
                <dl className="grid max-w-xl grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
                  <dt className="text-white/45">Costs</dt>
                  <dd>{a.upfront_cost_cad > 0 ? `about ${fmtCad(a.upfront_cost_cad)} up front, before rebates` : "nothing up front"}</dd>
                  <dt className="text-white/45">Bills</dt>
                  <dd>{a.annual_savings_cad > 0 ? `${fmtCad(a.annual_savings_cad)} lower a year` : a.annual_savings_cad < 0 ? `${fmtCad(-a.annual_savings_cad)} higher a year` : "no change"}</dd>
                  <dt className="text-white/45">Emissions</dt>
                  <dd>{fmtT(a.reduction_t_per_year)} t CO₂e lower a year</dd>
                  {a.first_step && (
                    <>
                      <dt className="text-white/45">First step</dt>
                      <dd>{a.first_step}</dd>
                    </>
                  )}
                </dl>
                <Link href={`/b/${a.building.id}`} className={`mt-3 inline-block text-sm ${LINK}`}>Open {a.building.name}&apos;s full plan</Link>
              </div>
            </details>
          </li>
        ))}
      </ol>
      {actions.length > SHOWN && (
        <button type="button" onClick={() => setAll((v) => !v)} aria-expanded={all} className={`mt-3 rounded text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ${LINK}`}>
          {all ? "Show fewer" : `Show all ${actions.length}`}
        </button>
      )}
    </>
  );
}

/** "The top 3 make up 93% of it." Tells the reader they can stop after the first few rows. */
function topShare(sorted: Ranked[], value: (a: Ranked) => number, total: number) {
  if (sorted.length <= 3 || !(total > 0)) return "";
  return ` The top three make up ${fmt((sorted.slice(0, 3).reduce((s, a) => s + value(a), 0) / total) * 100)}% of it.`;
}

/** Every action behind the "could save a year" figure, biggest saving first, so the rows add up to the headline. */
function SavingsBreakdown({ actions, total }: { actions: Ranked[]; total: number }) {
  const value = (a: Ranked) => a.annual_savings_cad;
  const sorted = [...actions].sort((x, y) => value(y) - value(x));
  return (
    <section id="savings-breakdown" aria-labelledby="savings-title" className={PANEL}>
      <h2 id="savings-title" className="text-xl font-medium tracking-[-0.02em]">
        {fmtCad(total)} a year, from {plural(sorted.length, "action")}. <span className="text-white/40">Biggest first.</span>
      </h2>
      <p className="mt-2 max-w-3xl text-sm text-white/60">
        Dollars off your bills each year.{topShare(sorted, value, total)} Click an action for its cost and first step.
      </p>
      <ActionRows actions={sorted} value={value} figure={(a) => <>{fmtCad(value(a))}<span className={SMALL}>a year</span></>} />
    </section>
  );
}

/**
 * Every action behind the "could cut a year" figure, biggest cut first, so the rows add up to the headline.
 * Actions that take longer than ten years to pay back (or never do) sit behind a closed section, outside the total.
 */
function CutsBreakdown({ actions }: { actions: Ranked[] }) {
  const value = (a: Ranked) => a.reduction_t_per_year;
  const byCut = (x: Ranked, y: Ranked) => value(y) - value(x);
  const counted = actions.filter(paysBack).sort(byCut);
  const rest = actions.filter((a) => !paysBack(a)).sort(byCut);
  const total = counted.reduce((s, a) => s + value(a), 0);
  const restTotal = rest.reduce((s, a) => s + value(a), 0);
  const figure = (a: Ranked) => <>{fmtT(value(a))}<span className={SMALL}>t a year</span></>;
  return (
    <section id="cuts-breakdown" aria-labelledby="cuts-title" className={PANEL}>
      <h2 id="cuts-title" className="text-xl font-medium tracking-[-0.02em]">
        {fmtT(total)} tonnes of CO₂e a year, from {plural(counted.length, "action")}. <span className="text-white/40">Biggest first.</span>
      </h2>
      <p className="mt-2 max-w-3xl text-sm text-white/60">
        Only actions that pay back within {PAYBACK_LIMIT_YEARS} years are counted.{topShare(counted, value, total)} Click an action for its cost and first step.
      </p>
      {counted.length ? <ActionRows actions={counted} value={value} figure={figure} /> : <p className="mt-4 text-sm text-white/60">No action pays back within {PAYBACK_LIMIT_YEARS} years yet.</p>}
      {rest.length > 0 && (
        <details className="group mt-6">
          <summary className={`cursor-pointer list-none rounded text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden ${LINK}`}>
            {plural(rest.length, "slower action")} could cut {fmtT(restTotal)} t more <ChevronDown className="inline size-4 transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <p className="mt-2 max-w-3xl text-sm text-white/60">These take longer than {PAYBACK_LIMIT_YEARS} years to pay back, or never do, so they are not in the number above.</p>
          <ActionRows actions={rest} value={value} figure={figure} />
        </details>
      )}
    </section>
  );
}

/** Funnel: say what is left to do. Sample buildings alone, or a building with no bills, are not a finished account. */
function FunnelPrompt({ rows }: { rows: { b: Entry["b"]; acts: Entry["acts"] }[] }) {
  const next = nextStep(rows);
  if (next.kind === "ready") return null;
  const add = next.kind === "add_building";
  return (
    <Card role="region" aria-label="Next step">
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

/** The ways to draw the monthly chart. Bars and area stack the buildings into a total; lines compare them side by side. */
const CHART_KINDS = {
  bars: { label: "Bars", describes: "stacked by building" },
  lines: { label: "Lines", describes: "one line for each building" },
  area: { label: "Area", describes: "stacked by building" },
};
type ChartKind = keyof typeof CHART_KINDS;

function MonthlyStack({ entries, year, kind }: { entries: Entry[]; year: number; kind: ChartKind }) {
  const shown = entries.filter((e) => e.fp);
  const config = Object.fromEntries(shown.map((e, i) => [`b${i}`, { label: e.b.name, color: SERIES[i % SERIES.length] }])) satisfies ChartConfig;
  const data = MONTHS.map((label, m) => {
    const key = `${year}-${String(m + 1).padStart(2, "0")}`;
    return Object.fromEntries([["label", label], ...shown.map((e, i) => [`b${i}`, e.fp!.by_month.find((x) => x.month === key)?.t ?? 0])]);
  });
  // Lines are not stacked, so their axis only has to reach the biggest single building.
  const peak = Math.max(0, ...data.map((row) => {
    const values = shown.map((_, i) => Number(row[`b${i}`] ?? 0));
    return kind === "lines" ? Math.max(0, ...values) : values.reduce((sum, v) => sum + v, 0);
  }));
  const digits = axisDigits(peak);
  const Chart = kind === "bars" ? BarChart : kind === "lines" ? LineChart : AreaChart;
  return (
    <ChartContainer config={config} className="aspect-auto h-72 w-full" role="img" aria-label={`Monthly emissions in ${year} for ${shown.length} buildings, as ${CHART_KINDS[kind].label.toLowerCase()}`}>
      <Chart data={data} margin={{ left: 0, right: 8, top: 8 }} accessibilityLayer>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis tickLine={false} axisLine={false} width="auto" tickFormatter={(v: number) => fmt(v, digits)} />
        <ChartTooltip cursor={kind === "bars" ? { fill: "var(--muted)" } : true} content={<ChartTooltipContent formatter={(v, name) => `${config[name as keyof typeof config]?.label}: ${Number(v).toLocaleString("en-CA", { maximumSignificantDigits: 3 })} t`} />} />
        <ChartLegend content={<ChartLegendContent />} />
        {/* Straight segments, not smoothed curves: a month is a separate reading and a curve invents values between them. */}
        {shown.map((_, i) =>
          kind === "bars" ? (
            <Bar key={i} dataKey={`b${i}`} stackId="1" fill={`var(--color-b${i})`} radius={i === shown.length - 1 ? [4, 4, 0, 0] : 0} maxBarSize={56} />
          ) : kind === "lines" ? (
            <Line key={i} dataKey={`b${i}`} type="linear" stroke={`var(--color-b${i})`} strokeWidth={2} dot={{ r: 3, fill: `var(--color-b${i})` }} activeDot={{ r: 5 }} />
          ) : (
            <Area key={i} dataKey={`b${i}`} type="linear" stackId="1" stroke={`var(--color-b${i})`} fill={`var(--color-b${i})`} fillOpacity={0.35} />
          ),
        )}
      </Chart>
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
