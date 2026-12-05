"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CheckCircle2, Circle, ExternalLink, Sprout } from "lucide-react";
import { BenchmarkGauge, CategoryBars, MaccChart, MonthlyChart, ProjectionChart, ScopeSplit } from "@/components/app/charts";
import { BusinessHeader } from "@/components/app/business-header";
import { ErrorState } from "@/components/app/error-state";
import { SectionLabel, StatCell, StatRow } from "@/components/app/marks";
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
import type { Action, Business, Footprint, Projection } from "@/lib/contracts";
import { CAR_SOURCE, CAR_SOURCE_URL, CAR_T_PER_YEAR, PAYBACK_LIMIT_YEARS, bestYear, carsPhrase, compareToTown, defaultSelection, topCuts, whatIf } from "@/lib/insights";
import { TOWN_SOURCE, townEstimate } from "@/lib/town-estimate";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";

export function Dashboard() {
  const { id } = useParams<{ id: string }>();
  const base = useLoad(() => Promise.all([api.business(id), api.activities(id)]), id);
  if (base.error) return <Shell><ErrorState error={base.error} onRetry={base.reload} title="Couldn't load this business" /></Shell>;
  if (!base.data) return <PageSkeleton />;
  const [b, acts] = base.data;
  const years = [...new Set(acts.map((a) => Number(a.period_start.slice(0, 4))))].sort((x, y) => y - x);
  // Open on the year with the most bills, so one recent bill doesn't hide a full year of data.
  return <Loaded b={b} years={years} startYear={bestYear(acts.map((a) => a.period_start), new Date().getFullYear() - 1)} />;
}

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto w-full max-w-6xl space-y-10 px-4 py-10 sm:px-8 lg:py-14">{children}</main>;
}

function Loaded({ b, years, startYear }: { b: Business; years: number[]; startYear: number }) {
  const [year, setYear] = useState(startYear);
  // One bill is enough to plan with: part-year hydro and gas are scaled to twelve months, and the page says so.
  // `enteredOnly` switches every number back to just the bills that were typed in.
  const [enteredOnly, setEnteredOnly] = useState(false);
  const key = `${b.id}/${year}`;
  const full = useLoad(() => api.footprint(b.id, year, true), key);
  const estimate = full.data?.year === year ? full.data.estimate : null;
  const showEntered = enteredOnly && !!estimate;
  const raw = useLoad(() => (showEntered ? api.footprint(b.id, year) : Promise.resolve(null)), `${key}/${showEntered}`);
  const fp = showEntered ? { data: raw.data ?? undefined, error: raw.error, reload: raw.reload } : full;
  const rest = useLoad(
    () => Promise.allSettled([api.actions(b.id, year, !showEntered), api.benchmark(b.id, year, !showEntered), api.projection(b.id, year, !showEntered)]),
    `${key}/${showEntered}`,
  );
  const [actions, bench, proj] = rest.data ?? [];
  const town = useLoad(
    () => (b.building_id && b.lng != null && b.lat != null ? townEstimate(b.building_id, b.lng, b.lat, new AbortController().signal) : Promise.resolve(null)),
    b.id,
  );

  const yearPicker = years.length > 1 && (
    <div className="flex items-center gap-2">
      <Label htmlFor="year" className="font-mono text-[11px] font-normal text-white/40">Year</Label>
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
          <Link href={`/b/${b.id}/data`} className={buttonVariants()}>Add your first bill</Link>
        </Card>
      </Shell>
    );

  const acts = actions?.status === "fulfilled" ? actions.value : null;
  const large = b.mode === "large_property";
  const estimated = !!estimate && !showEntered; // the numbers on screen include scaled-up bills
  const partial = !!estimate && showEntered; // the numbers on screen cover only part of the year
  // The town's number is for a whole year, so it is always set against the full-year footprint.
  const townCompare = full.data && town.data ? compareToTown(full.data.by_scope["1"] + full.data.by_scope["2"], town.data) : null;

  return (
    <Shell>
      <BusinessHeader b={b} current="dashboard">{yearPicker}</BusinessHeader>
      {fp.error && <ErrorState error={fp.error} onRetry={fp.reload} title="Couldn't calculate your footprint" />}
      {!fp.data && !fp.error && <Skeleton className="h-48" />}
      {full.data && estimate && <EstimateNotice b={b} full={full.data} showEntered={showEntered} onChange={setEnteredOnly} />}
      {fp.data && (
        <>
          {large ? <LargeLead b={b} fp={fp.data} bench={bench} estimated={estimated} partial={partial} /> : <SmallLead fp={fp.data} actions={acts} estimated={estimated} partial={partial} />}

          {acts && acts.length > 0 && <TopCuts actions={acts} total={fp.data.total_t} estimated={estimated} />}

          <SectionLabel n={2}>Your footprint</SectionLabel>
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Scope 1, 2 and 3</CardTitle>
                <CardDescription>{fmtT(fp.data.total_t)} tonnes CO₂e in {fp.data.year}{estimated ? ", full-year estimate" : partial ? ", from the bills entered so far" : ""}</CardDescription>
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
                      {bench.value.property_type.replaceAll("_", " ")} peers. You: <span className="tabular">{fmt(bench.value.intensity_kg_m2, 1)}</span> kg/m², median{" "}
                      <span className="tabular">{fmt(bench.value.peer_median_kg_m2, 1)}</span>.
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">{estimated ? "Uses your full-year estimate. " : ""}Source: {bench.value.source}</p>
                  </>
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Month by month</CardTitle>
                <CardDescription>Tonnes CO₂e, all scopes{estimate ? ". Only the bills you entered; estimated months are not drawn" : ""}</CardDescription>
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

          <SectionLabel n={3}>Action plan</SectionLabel>
          <Card>
            <CardHeader>
              <CardTitle className="text-xl">Your action plan</CardTitle>
              <CardDescription>
                Ranked by what each tonne of CO₂e avoided costs you. Solid bars save money, faint bars cost money. Wider bars cut more emissions.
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

          <SectionLabel n={4}>What if</SectionLabel>
          {proj?.status === "fulfilled" && acts ? (
            // Keyed so the switches go back to the default whenever the numbers behind them change.
            <WhatIfCard key={`${key}/${showEntered}`} p={proj.value} actions={acts} />
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>2030 and 2050</CardTitle>
                <CardDescription>Your path against Canada&apos;s targets</CardDescription>
              </CardHeader>
              <CardContent>
                {!proj ? <Skeleton className="h-64" /> : proj.status === "rejected" ? (
                  <p className="text-sm text-destructive">{(proj.reason as Error).message}</p>
                ) : (
                  <ProjectionChart p={proj.value} />
                )}
              </CardContent>
            </Card>
          )}

          <SectionLabel n={5}>On the map</SectionLabel>
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className={cn("overflow-hidden p-0", townCompare ? "lg:col-span-2" : "lg:col-span-3")}>
              <div className="relative h-full min-h-72">
                <Map
                  className="absolute inset-0 size-full"
                  selectedId={b.building_id}
                  overrides={b.building_id ? { [b.building_id]: { co2_t: fp.data.total_t } } : undefined}
                  flyTo={b.lng != null && b.lat != null ? { lng: b.lng, lat: b.lat, zoom: 16 } : null}
                />
                <p className="glass absolute bottom-3 left-3 rounded-full px-3 py-1 text-xs">Your building, with your {estimated ? "full-year estimate" : "real number"}</p>
              </div>
            </Card>
            {townCompare && full.data && town.data && (
              <TownCard town_t={town.data} mine_t={full.data.by_scope["1"] + full.data.by_scope["2"]} phrase={townCompare.phrase} estimated={!!estimate} />
            )}
          </div>

          <SectionLabel n={6}>Sources</SectionLabel>
          <FactorsUsed fp={fp.data} />
        </>
      )}
    </Shell>
  );
}

const LEAD = "md:grid-cols-[1fr_1fr_1.3fr] md:[&>*]:border-t-0 md:[&>*+*]:border-l";

const SCALED_SOURCE_NOTE = "Electricity is spread evenly over the year; gas follows Toronto's heating season.";
const list = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);

/** Says plainly that the headline numbers are scaled up from part of a year, and lets the user switch that off. */
function EstimateNotice({ b, full, showEntered, onChange }: { b: Business; full: Footprint; showEntered: boolean; onChange: (enteredOnly: boolean) => void }) {
  const est = full.estimate!;
  const option = (label: string, on: boolean, value: boolean) => (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => onChange(value)}
      className={cn("rounded-full px-4 py-1.5 text-sm outline-none transition focus-visible:ring-3 focus-visible:ring-ring/50", on ? "bg-white text-black" : "text-white/60 hover:text-white")}
    >
      {label}
    </button>
  );
  return (
    <section aria-label="Full-year estimate" className="flex flex-col gap-5 rounded-2xl bg-card p-6 ring-1 ring-white/10 lg:flex-row lg:items-start lg:justify-between">
      <div className="max-w-3xl">
        <h2 className="text-lg font-medium">{showEntered ? "Showing only the bills you entered" : `This is an estimate for all of ${full.year}`}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          You have entered {list(est.scaled.map((r) => `${fmt(r.days)} days of ${(CATEGORIES[r.category]?.label ?? r.category).toLowerCase()}`))} for {full.year}, which comes to{" "}
          <span className="tabular text-foreground">{fmtT(est.entered_t)} t</span> CO₂e. Scaled to twelve months that is about{" "}
          <span className="tabular text-foreground">{fmtT(full.total_t)} t</span>. {SCALED_SOURCE_NOTE} Each bill you add replaces part of the estimate with a real number.
        </p>
        <details className="mt-2 text-xs text-muted-foreground">
          <summary className="cursor-pointer underline underline-offset-2">How the estimate is made</summary>
          <ul className="mt-2 list-disc space-y-1 pl-4">
            {est.scaled.map((r) => (
              <li key={r.category}>
                {CATEGORIES[r.category]?.label ?? r.category}: <span className="tabular">{fmtT(r.entered_t)} t</span> entered, <span className="tabular">{fmtT(r.t)} t</span> for the year.
              </li>
            ))}
            {est.sources.map((src) => <li key={src}>{src}</li>)}
            <li>Fuel for vehicles, refrigerant, waste and purchases are not scaled; they stay exactly as entered.</li>
          </ul>
        </details>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <div role="group" aria-label="Numbers to show" className="flex gap-1 rounded-full border border-white/15 p-1">
          {option("Full-year estimate", !showEntered, false)}
          {option("Bills entered", showEntered, true)}
        </div>
        <Link href={`/b/${b.id}/data`} className={buttonVariants({ variant: "outline", size: "sm" })}>Add more bills</Link>
      </div>
    </section>
  );
}

function SmallLead({ fp, actions, estimated, partial }: { fp: Footprint; actions: Action[] | null; estimated: boolean; partial: boolean }) {
  const top = actions ? topCuts(actions) : [];
  const saved = top.reduce((s, a) => s + Math.max(0, a.annual_savings_cad), 0);
  const cut = top.reduce((s, a) => s + a.reduction_t_per_year, 0);
  const intensity = fp.intensity_kg_m2 != null ? `${fmt(fp.intensity_kg_m2, 1)} kg/m² from fuel and electricity` : "All scopes";
  return (
    <StatRow aria-label="Summary" className={LEAD}>
      <StatCell
        n={1}
        label={estimated ? `Estimated for all of ${fp.year}` : partial ? `Entered so far for ${fp.year}` : `Emitted in ${fp.year}`}
        value={fmtT(fp.total_t)}
        unit="t CO₂e"
        note={estimated && fp.estimate ? `${fmtT(fp.estimate.entered_t)} t entered so far. ${intensity}` : intensity}
      />
      <StatCell
        n={2}
        label="You could save a year"
        value={actions ? fmtCad(saved) : "…"}
        note={actions ? (top.length ? `and cut ${fmtT(cut)} t CO₂e a year with your top ${top.length === 1 ? "action" : `${top.length} actions`}` : "Add more data to unlock actions") : "Ranking actions…"}
      />
      <PlainTerms tonnes={fp.total_t} partial={partial} />
    </StatRow>
  );
}

/** The footprint as something you can picture: cars on the road for a year. */
function PlainTerms({ tonnes, partial }: { tonnes: number; partial: boolean }) {
  const phrase = carsPhrase(tonnes);
  return (
    <StatCell
      n={3}
      label="In plain terms"
      note={
        <>
          on the road for a year{partial ? ", from the bills entered so far" : ""}. One car is <span className="tabular">{CAR_T_PER_YEAR}</span> t a year.{" "}
          <a href={CAR_SOURCE_URL} target="_blank" rel="noreferrer" title={CAR_SOURCE} className="underline decoration-white/30 underline-offset-4 hover:decoration-white">Source: Natural Resources Canada</a>
        </>
      }
    >
      <p className="text-[clamp(1.8rem,3vw,2.6rem)] leading-[1.05] font-light tracking-[-0.04em]">{phrase[0].toUpperCase() + phrase.slice(1)}</p>
    </StatCell>
  );
}

const COUNT = ["", "cut", "two cuts", "three cuts"];

/** The cuts to start with, each with what it saves, what it costs, the rebate that applies and one thing to do first. */
function TopCuts({ actions, total, estimated }: { actions: Action[]; total: number; estimated: boolean }) {
  const cuts = topCuts(actions);
  if (!cuts.length) return null;
  return (
    <section aria-labelledby="top-cuts" className="space-y-6">
      <SectionLabel n={1}>Where to start</SectionLabel>
      <div>
        <h2 id="top-cuts" className="text-[clamp(1.6rem,3vw,2.4rem)] leading-[1.05] font-medium tracking-[-0.03em]">
          Your top {COUNT[cuts.length]}. <span className="text-white/40">Start here.</span>
        </h2>
        <p className="mt-3 max-w-2xl text-white/60">
          A cut is a change that lowers your emissions. The biggest ones whose bill savings repay their cost within {PAYBACK_LIMIT_YEARS} years come first, then the cheapest for each tonne of CO₂e avoided.
          {estimated ? " Worked out from your full-year estimate." : ""}
        </p>
      </div>
      <ol className="grid gap-4 lg:grid-cols-3">
        {cuts.map((a, i) => (
          <li key={a.id} className="flex">
            <Card className="w-full">
              <CardHeader>
                <CardTitle>
                  <span className="mr-2 font-mono text-[11px] font-normal text-white/35">[0{i + 1}]</span>{a.title}
                </CardTitle>
                <CardDescription>{a.description}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-4">
                <p className="text-4xl leading-none font-light tracking-[-0.04em] tabular-nums">
                  {a.annual_savings_cad > 0 ? fmtCad(a.annual_savings_cad) : a.annual_savings_cad < 0 ? fmtCad(-a.annual_savings_cad) : "$0"}{" "}
                  <span className="text-sm font-normal tracking-normal text-white/40">
                    {a.annual_savings_cad > 0 ? "saved a year" : a.annual_savings_cad < 0 ? "added to bills a year" : "bill savings"}
                  </span>
                </p>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                  <dt className="text-muted-foreground">Cuts</dt>
                  <dd className="tabular">
                    {fmtT(a.reduction_t_per_year)} t CO₂e a year{total > 0 ? ` (${fmt(Math.min(100, (a.reduction_t_per_year / total) * 100))}% of your footprint)` : ""}
                  </dd>
                  <dt className="text-muted-foreground">Pays back</dt>
                  <dd className="tabular">{a.payback_years != null ? `in ${fmt(a.payback_years, 1)} years` : "not from bill savings alone"}</dd>
                  <dt className="text-muted-foreground">Upfront</dt>
                  <dd className="tabular">about {fmtCad(a.upfront_cost_cad)}, before rebates</dd>
                  {a.incentives.length > 0 && (
                    <>
                      <dt className="text-muted-foreground">Rebate</dt>
                      <dd className="flex flex-col gap-1">
                        {a.incentives.map((inc) => (
                          <a key={inc.url} href={inc.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline underline-offset-2">
                            {inc.name} <ExternalLink className="size-3 shrink-0" aria-hidden />
                          </a>
                        ))}
                      </dd>
                    </>
                  )}
                </dl>
                {a.first_step && (
                  <div className="mt-auto border-t border-white/15 pt-4">
                    <p className="font-mono text-[11px] text-white/40">First step</p>
                    <p className="mt-1 text-sm">{a.first_step}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** The 2030 and 2050 chart with a switch per action: the line, the savings and the cost follow what is ticked. */
function WhatIfCard({ p, actions }: { p: Projection; actions: Action[] }) {
  const [on, setOn] = useState(() => defaultSelection(actions));
  const w = whatIf(p, actions, on);
  const toggle = (id: string) => setOn((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  const gap = w.t_2030 != null && w.target_2030 != null ? w.t_2030 - w.target_2030 : null;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">2030 and 2050: what if</CardTitle>
        <CardDescription>{p.target_label}. Switch actions on and off to see where they take you.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 lg:grid-cols-[1.7fr_1fr]">
        <div className="min-w-0">
          <ProjectionChart p={p} withActions={w.with_actions_t} actionsLabel="With the actions you picked" />
          <p className="mt-2 text-xs text-muted-foreground">
            Your line goes level once the actions you picked are in place: each one is a one-time cut, and nothing else is assumed to change. The target keeps falling to zero in 2050, so closing the gap takes more actions.
          </p>
          <dl aria-live="polite" className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
            <WhatIfStat label="Emissions cut a year" value={`${fmtT(w.cut_t)} t CO₂e`} sub={`${fmt(w.cut_pct)}% of your footprint`} />
            <WhatIfStat label="Saved a year" value={fmtCad(w.savings_cad)} sub="on energy and fuel bills" />
            <WhatIfStat label="Upfront" value={fmtCad(w.upfront_cad)} sub="before rebates" />
            {gap != null && w.t_2030 != null && w.target_2030 != null && (
              <WhatIfStat
                label="In 2030"
                value={`${fmtT(w.t_2030)} t`}
                sub={gap <= 0.005 ? `meets the ${fmtT(w.target_2030)} t target` : `${fmtT(gap)} t above the ${fmtT(w.target_2030)} t target`}
              />
            )}
          </dl>
        </div>
        <fieldset className="min-w-0">
          <legend className="text-sm font-medium">Actions switched on</legend>
          <p className="mt-1 text-xs text-muted-foreground">To start, the ones that pay back within {PAYBACK_LIMIT_YEARS} years are on.</p>
          <ul className="mt-3 space-y-0.5">
            {actions.map((a) => (
              <li key={a.id}>
                <label className="flex cursor-pointer items-start gap-3 rounded-xl px-2 py-1.5 hover:bg-white/5 has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
                  <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-foreground outline-none" checked={on.includes(a.id)} onChange={() => toggle(a.id)} />
                  <span className="min-w-0">
                    <span className="block text-sm">{a.title}</span>
                    <span className="block tabular text-xs text-muted-foreground">
                      cuts {fmtT(a.reduction_t_per_year)} t CO₂e, {a.annual_savings_cad >= 0 ? `saves ${fmtCad(a.annual_savings_cad)}` : `adds ${fmtCad(-a.annual_savings_cad)}`} a year
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={buttonVariants({ variant: "outline", size: "sm" })} onClick={() => setOn(actions.map((a) => a.id))}>All on</button>
            <button type="button" className={buttonVariants({ variant: "outline", size: "sm" })} onClick={() => setOn([])}>All off</button>
            <button type="button" className={buttonVariants({ variant: "ghost", size: "sm" })} onClick={() => setOn(defaultSelection(actions))}>Reset</button>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Each action&apos;s cut is added up on its own. Two actions that work on the same fuel will cut a little less together than the sum shown.
          </p>
        </fieldset>
      </CardContent>
    </Card>
  );
}

function WhatIfStat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="border-t border-white/15 pt-3">
      <dt className="font-mono text-[11px] text-white/40">{label}</dt>
      <dd className="mt-2 text-2xl leading-none font-light tracking-[-0.03em] tabular-nums">{value}</dd>
      <dd className="text-xs text-muted-foreground">{sub}</dd>
    </div>
  );
}

/** The building's own fuel-and-electricity number beside what the town map guessed for it before any bills. */
function TownCard({ town_t, mine_t, phrase, estimated }: { town_t: number; mine_t: number; phrase: string; estimated: boolean }) {
  const max = Math.max(town_t, mine_t, 0.0001);
  const row = (label: string, t: number, strong: boolean) => (
    <div>
      <div className="flex justify-between gap-3 text-sm">
        <span>{label}</span>
        <span className="tabular">{fmtT(t)} t</span>
      </div>
      <div className="mt-1 h-2 rounded-full bg-muted" aria-hidden>
        <div className={cn("h-2 rounded-full", strong ? "bg-foreground" : "bg-foreground/40")} style={{ width: `${(t / max) * 100}%` }} />
      </div>
    </div>
  );
  return (
    <Card>
      <CardHeader>
        <CardTitle>Against the town&apos;s estimate</CardTitle>
        <CardDescription>Fuel and electricity, tonnes CO₂e a year</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {row(estimated ? "Your bills, scaled to a year" : "Your bills", mine_t, true)}
        {row("Town estimate for this building", town_t, false)}
        <p className="text-sm">
          Your building runs <strong>{phrase}</strong> the town&apos;s estimate.
        </p>
        <p className="text-xs text-muted-foreground">
          The town&apos;s number is an average for buildings of this size and use, so a gap is normal. {TOWN_SOURCE}.
        </p>
      </CardContent>
    </Card>
  );
}

function nextJuly1(now: Date) {
  const y = now.getMonth() > 6 || (now.getMonth() === 6 && now.getDate() > 1) ? now.getFullYear() + 1 : now.getFullYear();
  return new Date(y, 6, 1);
}

function LargeLead({ b, fp, bench, estimated, partial }: { b: Business; fp: Footprint; bench?: PromiseSettledResult<{ peer_median_kg_m2: number }>; estimated: boolean; partial: boolean }) {
  const [now] = useState(() => new Date());
  const due = nextJuly1(now);
  const days = Math.ceil((due.getTime() - now.getTime()) / 86_400_000);
  const months = fp.by_month.filter((m) => m.t > 0).length; // the API lists all twelve months, empty ones as 0
  const when = estimated ? `${fp.year}, estimated` : partial ? `${fp.year} so far` : String(fp.year);
  const median = bench?.status === "fulfilled" ? bench.value.peer_median_kg_m2 : null;
  const steps = [
    { done: true, text: "Building identified and floor area confirmed" },
    { done: months >= 12, text: `12 months of energy data (${months} of 12 entered for ${fp.year})` },
    { done: false, text: "Create or link your ENERGY STAR Portfolio Manager property" },
    { done: false, text: "Submit through Portfolio Manager to Ontario's EWRB" },
  ];
  return (
    <StatRow aria-label="Summary" className={LEAD}>
      <StatCell
        n={1}
        label={`Intensity ${when}`}
        value={fp.intensity_kg_m2 != null ? fmt(fp.intensity_kg_m2, 1) : "—"}
        unit="kg CO₂e/m²"
        note={median != null ? `Peer median ${fmt(median, 1)} kg/m² (scope 1 + 2)` : "Scope 1 + 2 per m² of floor area"}
      />
      <StatCell
        n={2}
        label={`Total ${when}`}
        value={fmtT(fp.total_t)}
        unit="t CO₂e"
        note={<>{fmt(b.floor_area_m2)} m², all scopes. About {carsPhrase(fp.total_t)} on the road for a year (<a href={CAR_SOURCE_URL} target="_blank" rel="noreferrer" title={CAR_SOURCE} className="underline underline-offset-2">{CAR_T_PER_YEAR} t each, NRCan</a>).</>}
      />
      <StatCell n={3} label="Ontario EWRB report due" className="justify-start">
       <div>
        <p className="text-[clamp(1.8rem,3vw,2.6rem)] leading-[1.05] font-light tracking-[-0.04em]">
          July 1, {due.getFullYear()} <span className="text-[0.45em] tracking-normal text-white/40">in {days} days</span>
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
      </StatCell>
    </StatRow>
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
              <TableCell className="tabular text-muted-foreground">{i + 1}</TableCell>
              <TableCell className="min-w-64 whitespace-normal">
                <p className="font-medium">{a.title} <span className="text-xs font-normal text-muted-foreground">· Scope {a.scope}</span></p>
                <p className="text-xs text-muted-foreground">{a.description}</p>
                {a.first_step && <p className="mt-1 text-xs"><span className="text-muted-foreground">First step:</span> {a.first_step}</p>}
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
              <TableCell className="text-right tabular">{fmtT(a.reduction_t_per_year)}</TableCell>
              <TableCell className={`text-right tabular ${a.cost_per_tonne_cad < 0 ? "text-moss" : "text-ember"}`}>{fmtCad(a.cost_per_tonne_cad)}</TableCell>
              <TableCell className="text-right tabular">{fmtCad(a.upfront_cost_cad)}</TableCell>
              <TableCell className="text-right tabular">{fmtCad(a.annual_savings_cad)}</TableCell>
              <TableCell className="text-right tabular">{a.payback_years != null ? `${fmt(a.payback_years, 1)} yrs` : "—"}</TableCell>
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
                <TableCell className="text-right tabular">{r.factor.toLocaleString("en-CA", { maximumSignificantDigits: 4 })} <span className="text-xs text-muted-foreground">{r.unit}</span></TableCell>
                <TableCell className="min-w-56 whitespace-normal">{r.source}</TableCell>
                <TableCell className="text-right tabular">{r.year}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
