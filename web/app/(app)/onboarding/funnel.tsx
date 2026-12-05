"use client";
import { use, useEffect, useState } from "react";
import { browser } from "react-dom";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import { Check, Loader2, MapPin } from "lucide-react";
import { ErrorState } from "@/components/app/error-state";
import { Logo } from "@/components/app/logo";
import { Map } from "@/components/app/map";
import { BaseUnitHint, UnitSelect } from "@/components/app/unit-select";
import { BillPhoto } from "@/components/app/bill-photo";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { api, clerkEnabled, usingMock } from "@/lib/api";
import { BUSINESS_TYPES, CATEGORIES, M2_TO_SQFT, MODE_LABEL, fmt, fmtT, modeReason, toBaseQuantity } from "@/lib/categories";
import type { Business, BusinessType, Category, Mode, SelectedBuilding } from "@/lib/contracts";
import { EMPTY_DRAFT, STEPS, buildingArea, clearDraft, lastMonth, loadDraft, parseArea, resolveStep, saveDraft, stepHref, type Draft, type StepId } from "@/lib/funnel";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";
import { APP_HOME } from "@/lib/app-url";

const NO_STORE = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
/** sessionStorage, or nothing when the browser blocks it: the draft then just doesn't survive a refresh. */
function draftStore() {
  try {
    return window.sessionStorage;
  } catch {
    return NO_STORE;
  }
}

const floors = (n: number) => `${Math.max(1, n)} ${n > 1 ? "floors" : "floor"}`;
const buildingUse = (use: string) => BUSINESS_TYPES[use as BusinessType] ?? use.replaceAll("_", " ");

/** Landing → sign up → building → business → first bill → your number → dashboard. One step per screen. */
export function Funnel() {
  use(browser("The onboarding draft is kept in sessionStorage."));
  const router = useRouter();
  const params = useSearchParams();
  const businessId = params.get("b");
  const step = resolveStep(params.get("step"), businessId);
  const [draft, setDraft] = useState(() => loadDraft(draftStore()));

  function update(patch: Partial<Draft>) {
    const next = { ...draft, ...patch };
    setDraft(next);
    saveDraft(draftStore(), next);
  }
  function created(id: string) {
    clearDraft(draftStore());
    setDraft(EMPTY_DRAFT);
    // replace, not push: Back must not return to a filled-in form that would create the building twice.
    router.replace(stepHref("bill", id));
  }

  return (
    <>
      <TopBar step={step} />
      {step === "building" && <BuildingStep draft={draft} update={update} onNext={() => router.push(stepHref("business"))} />}
      {step === "business" && <BusinessStep draft={draft} update={update} onCreated={created} />}
      {step === "bill" && <BillStep key={businessId} id={businessId!} onSaved={() => router.push(stepHref("done", businessId))} />}
      {step === "done" && <DoneStep key={businessId} id={businessId!} />}
    </>
  );
}

function TopBar({ step }: { step: StepId }) {
  const at = STEPS.findIndex((s) => s.id === step);
  // Once the building exists, going back to the first two steps would only make a second one.
  const exists = at >= 2;
  return (
    <header className="shrink-0 border-b border-white/10">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-8">
        <Link href={APP_HOME} className="flex items-center gap-2 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <Logo className="size-6 text-foreground" />
          <span className="text-lg font-semibold tracking-tight">Ac0rn</span>
        </Link>
        {usingMock && <span className="hidden rounded-full border border-white/20 px-2 py-0.5 font-mono text-[11px] text-white/60 sm:inline">Browser-only demo</span>}
        <nav aria-label="Progress" className="ml-auto hidden md:block">
          <ol className="flex items-center gap-2 text-sm">
            {STEPS.map((s, i) => {
              const done = i < at;
              const on = i === at;
              const body = (
                <>
                  <span className={cn("flex items-center font-mono text-[11px]", on ? "text-white" : done ? "text-white/60" : "text-white/35")}>
                    {done ? <Check className="size-3" aria-hidden /> : `[0${i + 1}]`}
                  </span>
                  <span className={cn(on ? "text-foreground" : "text-muted-foreground", !on && "hidden lg:inline")}>
                    {s.label}
                    {done && <span className="sr-only"> (done)</span>}
                  </span>
                </>
              );
              return (
                <li key={s.id} className="flex items-center gap-2" aria-current={on ? "step" : undefined}>
                  {i > 0 && <span aria-hidden className={cn("h-px w-5", i <= at ? "bg-foreground/60" : "bg-border")} />}
                  {done && !exists ? (
                    <Link href={stepHref(s.id)} className="flex items-center gap-2 rounded-md outline-none hover:[&>span:last-child]:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">{body}</Link>
                  ) : (
                    <span className="flex items-center gap-2">{body}</span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
        <Link href="/dashboard" className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "ml-auto text-muted-foreground md:ml-2")}>
          {step === "done" ? "All buildings" : exists ? "Finish later" : "Skip for now"}
        </Link>
        {clerkEnabled && <UserButton />}
      </div>
      <div className="px-4 pb-3 md:hidden">
        <p className="mb-2 text-xs text-muted-foreground">
          Step {at + 1} of {STEPS.length}: <span className="text-foreground">{STEPS[at].label}</span>
        </p>
        <Progress value={((at + 1) / STEPS.length) * 100} aria-label={`Step ${at + 1} of ${STEPS.length}`} />
      </div>
    </header>
  );
}

/** The frame steps 2 to 4 share: a heading, the main column, and a narrow side column. */
function Shell({ title, lead, children, aside }: { title: string; lead: React.ReactNode; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <main className="mx-auto grid w-full max-w-5xl flex-1 content-start gap-8 px-4 py-8 sm:px-8 lg:grid-cols-[1fr_20rem] lg:py-12">
      <header className="lg:col-span-2">
        <h1 className="text-[clamp(1.9rem,3.6vw,3rem)] leading-[1.05] font-medium tracking-[-0.03em]">{title}</h1>
        <p className="mt-4 max-w-2xl text-white/60">{lead}</p>
      </header>
      <div className="flex min-w-0 flex-col gap-6">{children}</div>
      {aside && <aside className="flex min-w-0 flex-col gap-6">{aside}</aside>}
    </main>
  );
}

function ShellLoading() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-4 sm:p-6 lg:p-8" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-9 w-64" />
      <Skeleton className="h-80" />
    </div>
  );
}

function ShellError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-start gap-4 p-4 sm:p-6 lg:p-8">
      <ErrorState error={error} onRetry={onRetry} title="Couldn't load this building" />
      <Link href="/onboarding" className={buttonVariants({ variant: "outline" })}>Start again</Link>
    </div>
  );
}

// ---------- step 1: find your building ----------
function BuildingStep({ draft, update, onNext }: { draft: Draft; update: (patch: Partial<Draft>) => void; onNext: () => void }) {
  const b = draft.building;
  // Fly only to a building restored from the draft. A fresh click must not move the map under the cursor.
  const [restored] = useState(b);

  function pick(next: SelectedBuilding) {
    update({ building: next, area: String(buildingArea(next)), type: next.use in BUSINESS_TYPES ? next.use : draft.type });
  }

  return (
    <main className="flex flex-1 flex-col lg:grid lg:min-h-0 lg:grid-cols-[1fr_24rem] lg:grid-rows-[auto_1fr]">
      <div className="p-4 sm:p-6 lg:col-start-2 lg:border-l lg:pb-2">
        <h1 className="text-2xl font-medium sm:text-3xl">Find your building</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Zoom in and click it. Its footprint and floors come from the Town of Oakville&apos;s open data, so there is nothing to measure.
        </p>
      </div>
      <div className="relative min-h-[50vh] border-y lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:min-h-0 lg:border-y-0">
        <Map
          className="absolute inset-0 size-full"
          selectedId={b?.id ?? null}
          onSelect={pick}
          flyTo={restored ? { lng: restored.lng, lat: restored.lat, zoom: 17 } : null}
        />
      </div>
      <div className="flex flex-col gap-4 p-4 sm:p-6 lg:col-start-2 lg:overflow-y-auto lg:border-l">
        <Card size="sm" aria-live="polite">
          {b ? (
            <>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 font-sans text-xs font-medium text-muted-foreground">
                  <MapPin className="size-3.5" aria-hidden /> Building {b.id}, {buildingUse(b.use).toLowerCase()}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="tabular text-3xl font-semibold tracking-tight">
                  {fmt(buildingArea(b))} <span className="text-sm font-normal text-muted-foreground">m² floor area</span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {fmt(b.area_m2)} m² footprint × {floors(b.floors)}. Town estimate before your bills: {fmtT(b.co2_t)} t CO₂e a year.
                </p>
              </CardContent>
            </>
          ) : (
            <CardContent className="text-muted-foreground">No building picked yet. Click one on the map.</CardContent>
          )}
        </Card>
        <div className="mt-auto flex flex-col gap-2 pt-2">
          <Button size="lg" className="h-11 text-base" disabled={!b} onClick={onNext}>
            {b ? "Continue with this building" : "Pick a building to continue"}
          </Button>
          <Button variant="ghost" className="text-muted-foreground" onClick={() => { update({ building: null }); onNext(); }}>
            I can&apos;t find it, I&apos;ll type my floor area
          </Button>
        </div>
      </div>
    </main>
  );
}

// ---------- step 2: about your business ----------
function BusinessStep({ draft, update, onCreated }: { draft: Draft; update: (patch: Partial<Draft>) => void; onCreated: (id: string) => void }) {
  const b = draft.building;
  const type = (draft.type in BUSINESS_TYPES ? draft.type : EMPTY_DRAFT.type) as BusinessType;
  const area = parseArea(draft.area);
  const key = `${area}|${type}`;
  const [mode, setMode] = useState<{ for: string; mode?: Mode; error?: Error } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  // Ask the API which dashboard this building gets, debounced while typing. Answers are tagged so a slow one can't overwrite a newer one.
  useEffect(() => {
    if (area == null) return;
    const asked = `${area}|${type}`;
    const t = setTimeout(() => {
      api.detect(area, type).then(
        (r) => setMode({ for: asked, mode: r.mode }),
        (e: Error) => setMode({ for: asked, error: e }),
      );
    }, 300);
    return () => clearTimeout(t);
  }, [area, type]);
  const answer = mode?.for === key ? mode : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (area == null || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const made = await api.createBusiness({
        name: draft.name.trim(),
        business_type: type,
        building_id: b?.id ?? null,
        floor_area_m2: area,
        lng: b?.lng ?? null,
        lat: b?.lat ?? null,
      });
      onCreated(made.id);
    } catch (err) {
      setError(err as Error);
      setSubmitting(false);
    }
  }

  return (
    <Shell
      title="About your business"
      lead="Three answers. They decide which factors, peers and actions we compare you with."
      aside={
        <Card size="sm">
          <CardHeader>
            <CardTitle className="font-sans text-xs font-medium text-muted-foreground">Your building</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {b ? (
              <p>
                Building <span className="tabular">{b.id}</span>
                <span className="block text-xs text-muted-foreground">
                  {fmt(b.area_m2)} m² footprint × {floors(b.floors)}, {buildingUse(b.use).toLowerCase()}
                </span>
              </p>
            ) : (
              <p className="text-muted-foreground">Not picked on the map. Your building still gets a dashboard, it just won&apos;t light up on the town map.</p>
            )}
            <Link href={stepHref("building")} className="text-xs font-medium underline underline-offset-2">
              {b ? "Pick a different building" : "Pick it on the map"}
            </Link>
          </CardContent>
        </Card>
      }
    >
      <Card>
        <CardContent>
          <form onSubmit={submit} className="flex flex-col gap-6">
            <div className="space-y-2">
              <Label htmlFor="name">Business or property name</Label>
              <Input id="name" required value={draft.name} onChange={(e) => update({ name: e.target.value })} placeholder="e.g. Kerr Street Bakery" autoComplete="organization" />
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="area">Floor area (m²)</Label>
                <Input id="area" type="number" inputMode="decimal" min={1} step="any" required value={draft.area} onChange={(e) => update({ area: e.target.value })} aria-describedby="area-hint" />
                <p id="area-hint" className="text-xs text-muted-foreground">
                  {area != null ? `About ${fmt(area * M2_TO_SQFT)} sq ft. ` : ""}
                  {b ? "Filled in from footprint × floors. Change it if you only use part of the building." : "All the floors you occupy."}
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="type">Business type</Label>
                <NativeSelect id="type" value={type} onChange={(e) => update({ type: e.target.value })} className="w-full">
                  {Object.entries(BUSINESS_TYPES).map(([k, v]) => (
                    <NativeSelectOption key={k} value={k}>{v}</NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>
            </div>

            <div className="rounded-lg bg-muted p-4" aria-live="polite">
              <p className="text-xs font-medium text-muted-foreground">Your dashboard</p>
              {area == null ? (
                <p className="mt-1 text-sm text-muted-foreground">Enter a floor area to see which view you get.</p>
              ) : answer?.error ? (
                <p className="mt-1 text-sm text-muted-foreground">Couldn&apos;t check this just now ({answer.error.message}). You can still continue.</p>
              ) : answer?.mode ? (
                <>
                  <Badge className="mt-2" variant={answer.mode === "large_property" ? "default" : "outline"}>{MODE_LABEL[answer.mode]}</Badge>
                  <p className="mt-2 text-sm">{modeReason(answer.mode, area, type)}</p>
                </>
              ) : (
                <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" aria-hidden /> Checking
                </p>
              )}
            </div>

            {error && <ErrorState error={error} title="Couldn't create your building" />}

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
              <Link href={stepHref("building")} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 px-4 text-base")}>Back</Link>
              <Button type="submit" size="lg" className="h-11 px-5 text-base" disabled={submitting || area == null || !draft.name.trim()}>
                {submitting && <Loader2 className="animate-spin" aria-hidden />}
                Create and add a bill
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              By continuing you agree to our <Link href="/terms" className="underline underline-offset-2">Terms</Link> and{" "}
              <Link href="/privacy" className="underline underline-offset-2">Privacy Policy</Link>.
            </p>
          </form>
        </CardContent>
      </Card>
    </Shell>
  );
}

function BusinessSummary({ b }: { b: Business }) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="font-sans text-xs font-medium text-muted-foreground">Your building</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <p className="font-medium">{b.name}</p>
        <p className="text-xs text-muted-foreground">
          {BUSINESS_TYPES[b.business_type]}, {fmt(b.floor_area_m2)} m² ({fmt(b.floor_area_m2 * M2_TO_SQFT)} sq ft)
        </p>
        <Badge variant={b.mode === "large_property" ? "default" : "outline"}>{MODE_LABEL[b.mode]}</Badge>
      </CardContent>
    </Card>
  );
}

// ---------- step 3: first bill ----------
const FIRST_BILLS: { category: Category; label: string }[] = [
  { category: "electricity", label: "Hydro bill" },
  { category: "natural_gas", label: "Enbridge gas bill" },
];

function BillStep({ id, onSaved }: { id: string; onSaved: () => void }) {
  const base = useLoad(() => Promise.all([api.business(id), api.activities(id)]), id);
  const [category, setCategory] = useState<Category>("electricity");
  const [[start, end], setDates] = useState(() => lastMonth());
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState(CATEGORIES.electricity.unit);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  if (base.error) return <ShellError error={base.error} onRetry={base.reload} />;
  if (!base.data) return <ShellLoading />;
  const [b, acts] = base.data;
  const meta = CATEGORIES[category];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setProblem(null);
    // Saved in the category's base unit whichever unit it was typed in.
    const amount = toBaseQuantity(category, Number(quantity), unit) ?? Number(quantity);
    try {
      const r = await api.addActivities(id, [{ period_start: start, period_end: end, category, quantity: amount, unit: meta.unit, subcategory: null, notes: null }]);
      if (!r.errors.length) return onSaved();
      setProblem(r.errors.map((x) => x.message).join("; "));
    } catch (err) {
      setProblem((err as Error).message);
    }
    setBusy(false);
  }

  return (
    <Shell
      title="Add your first bill"
      lead={<>{b.name} is set up. One recent hydro or gas bill is enough to get a first number. You can add the rest of the year afterwards.</>}
      aside={
        <>
          <BusinessSummary b={b} />
          {acts.length > 0 && (
            <Card size="sm">
              <CardContent className="flex flex-col gap-3">
                <p className="text-muted-foreground">This building already has {acts.length} {acts.length === 1 ? "row" : "rows"} of data.</p>
                <Link href={stepHref("done", id)} className="text-xs font-medium underline underline-offset-2">See your number</Link>
              </CardContent>
            </Card>
          )}
        </>
      }
    >
      <Card>
        <CardContent>
          <BillPhoto
            className="mb-6"
            onRead={(r) => {
              if (r.category) setCategory(r.category);
              if (r.quantity != null && r.unit) { setQuantity(String(r.quantity)); setUnit(r.unit); }
              if (r.start && r.end) setDates([r.start, r.end]);
            }}
          />
          <form onSubmit={submit} className="flex flex-col gap-6">
            <fieldset className="space-y-2">
              <legend className="text-sm leading-none font-medium">Which bill do you have?</legend>
              <div className="flex w-fit gap-1 rounded-lg border bg-card p-1">
                {FIRST_BILLS.map((f) => (
                  <button
                    key={f.category}
                    type="button"
                    aria-pressed={category === f.category}
                    onClick={() => { setCategory(f.category); setUnit(CATEGORIES[f.category].unit); }}
                    className={cn("rounded-md px-3 py-1.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50", category === f.category ? "bg-foreground text-background" : "hover:bg-muted")}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">{meta.label}: {meta.hint.charAt(0).toLowerCase() + meta.hint.slice(1)}.</p>
            </fieldset>

            <div className="grid gap-6 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="start">Period start</Label>
                <Input id="start" type="date" required value={start} onChange={(e) => setDates([e.target.value, end])} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="end">Period end</Label>
                <Input id="end" type="date" required min={start} value={end} onChange={(e) => setDates([start, e.target.value])} />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="qty">Amount used</Label>
                <div className="flex items-center gap-2">
                  <Input id="qty" type="number" inputMode="decimal" min={0} step="any" required value={quantity} onChange={(e) => setQuantity(e.target.value)} />
                  <UnitSelect id="qty-unit" category={category} unit={unit} onChange={setUnit} />
                </div>
                <BaseUnitHint category={category} quantity={quantity} unit={unit} />
              </div>
            </div>

            {problem && <ErrorState error={new Error(problem)} title="Couldn't save this bill" />}

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
              <Link href={`/b/${id}`} className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "h-11 px-4 text-base text-muted-foreground")}>Skip for now</Link>
              <Button type="submit" size="lg" className="h-11 px-5 text-base" disabled={busy || quantity === ""}>
                {busy && <Loader2 className="animate-spin" aria-hidden />}
                Save and see your number
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <p className="text-sm text-muted-foreground">
        Have a whole year, or fuel, waste and supplier spend?{" "}
        <Link href={`/b/${id}/data`} className="font-medium text-foreground underline underline-offset-2">Upload a CSV or enter other data</Link>
      </p>
    </Shell>
  );
}

// ---------- step 4: your number ----------
function DoneStep({ id }: { id: string }) {
  const router = useRouter();
  const d = useLoad(async () => {
    const [b, acts] = await Promise.all([api.business(id), api.activities(id)]);
    if (!acts.length) return { b, acts, fp: null, full: null };
    const year = Math.max(...acts.map((a) => Number(a.period_start.slice(0, 4))));
    // The full-year estimate is a bonus line here, so a failure to get it never blocks the real number.
    const [fp, full] = await Promise.all([api.footprint(id, year), api.footprint(id, year, true).catch(() => null)]);
    return { b, acts, fp, full };
  }, id);
  // Nothing to show without a bill: this step only makes sense after step 3.
  const empty = !!d.data && !d.data.fp;
  useEffect(() => {
    if (empty) router.replace(stepHref("bill", id));
  }, [empty, id, router]);

  if (d.error) return <ShellError error={d.error} onRetry={d.reload} />;
  if (!d.data?.fp) return <ShellLoading />;
  const { b, acts, fp, full } = d.data;
  const rows = acts.filter((a) => a.period_start.startsWith(String(fp.year))).length;
  const onMap = b.building_id != null && b.lng != null && b.lat != null;

  return (
    <Shell
      title="Your first number"
      lead={<>This is what {b.name} has entered so far. Your dashboard scales it to a full year to rank the cuts worth making, and every bill you add makes that estimate more real.</>}
      aside={<BusinessSummary b={b} />}
    >
      <Card>
        <CardHeader>
          <CardTitle className="font-sans text-xs font-medium text-muted-foreground">
            Emitted in {fp.year}, from {rows} {rows === 1 ? "bill" : "bills"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="tabular text-5xl font-semibold tracking-tight">
            {fmtT(fp.total_t)} <span className="text-base font-normal text-muted-foreground">t CO₂e</span>
          </p>
          {full?.estimate && (
            <p className="mt-2 text-sm text-muted-foreground">
              Over a full year that is about <span className="tabular text-foreground">{fmtT(full.total_t)} t</span>. This is an estimate: electricity is spread evenly and gas follows Toronto&apos;s heating season.
            </p>
          )}
          {fp.factors_used.length > 0 && (
            <ul className="mt-4 space-y-1 text-xs text-muted-foreground">
              {fp.factors_used.map((f) => (
                <li key={f.category}>
                  {CATEGORIES[f.category]?.label ?? f.category}: <span className="tabular">{f.factor}</span> {f.unit}. {f.source} ({f.year})
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {onMap && (
        <Card className="overflow-hidden p-0">
          <p className="border-b border-white/10 px-4 py-2.5 text-sm font-medium text-muted-foreground">Your building, with your number</p>
          <div className="relative h-72">
            <Map
              className="absolute inset-0 size-full"
              selectedId={b.building_id}
              overrides={{ [b.building_id!]: { co2_t: fp.total_t } }}
              flyTo={{ lng: b.lng!, lat: b.lat!, zoom: 16 }}
            />
          </div>
        </Card>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        <Link href={`/b/${id}`} className={cn(buttonVariants({ size: "lg" }), "h-11 px-5 text-base")}>Open your dashboard</Link>
        <Link href={`/b/${id}/data`} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 px-5 text-base")}>Add more bills</Link>
      </div>
    </Shell>
  );
}
