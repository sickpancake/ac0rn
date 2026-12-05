"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CheckCircle2, Download, Loader2, Upload } from "lucide-react";
import { BillPhoto } from "@/components/app/bill-photo";
import { BusinessHeader } from "@/components/app/business-header";
import { ErrorState } from "@/components/app/error-state";
import { PageSkeleton } from "@/components/app/page-skeleton";
import { BaseUnitHint, UnitSelect } from "@/components/app/unit-select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOptGroup, NativeSelectOption } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/lib/api";
import { CATEGORIES, CATEGORY_KEYS, NEXT_UNIT_UP, fmt, fmtQty, toBaseQuantity } from "@/lib/categories";
import type { Activity, Business, Category, ImportResult } from "@/lib/contracts";
import { useLoad } from "@/lib/use-load";

export function DataEntry() {
  const { id } = useParams<{ id: string }>();
  const base = useLoad(() => Promise.all([api.business(id), api.activities(id)]), id);
  if (base.error)
    return (
      <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
        <ErrorState error={base.error} onRetry={base.reload} title="Couldn't load this business" />
      </main>
    );
  if (!base.data) return <PageSkeleton />;
  const [b, acts] = base.data;
  return (
    <main className="mx-auto w-full max-w-6xl space-y-8 px-4 py-10 sm:px-6">
      <BusinessHeader b={b} current="data" />
      {acts.length === 0 && (
        <Alert>
          <CheckCircle2 aria-hidden className="text-moss" />
          <AlertTitle>{b.name} is set up</AlertTitle>
          <AlertDescription>Start with one recent hydro or Enbridge bill. Twelve months gives you a full-year footprint.</AlertDescription>
        </Alert>
      )}
      <Tabs defaultValue="form">
        <TabsList>
          <TabsTrigger value="form">Enter a bill</TabsTrigger>
          <TabsTrigger value="csv">Upload CSV</TabsTrigger>
        </TabsList>
        <TabsContent value="form" className="mt-4">
          <ActivityForm b={b} onSaved={base.reload} />
        </TabsContent>
        <TabsContent value="csv" className="mt-4">
          <CsvUpload b={b} onSaved={base.reload} />
        </TabsContent>
      </Tabs>
      <ActivityList b={b} acts={acts} />
    </main>
  );
}

const SCOPE_GROUPS = [1, 2, 3].map((s) => ({ scope: s, keys: CATEGORY_KEYS.filter((k) => CATEGORIES[k].scope === s) }));
const SCOPE_GROUP_LABEL = ["", "Scope 1: fuel burned on site", "Scope 2: electricity", "Scope 3: supply chain and other"];

function monthBounds() {
  const d = new Date();
  const start = new Date(d.getFullYear(), d.getMonth() - 1, 1);
  const end = new Date(d.getFullYear(), d.getMonth(), 0);
  const iso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  return [iso(start), iso(end)];
}

function ActivityForm({ b, onSaved }: { b: Business; onSaved: () => void }) {
  const [category, setCategory] = useState<Category>("electricity");
  const [[start, end], setDates] = useState(monthBounds);
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState(CATEGORIES.electricity.unit);
  const [sub, setSub] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const meta = CATEGORIES[category];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    // Saved in the category's base unit whichever unit it was typed in.
    const typed = Number(quantity);
    const amount = toBaseQuantity(category, typed, unit) ?? typed;
    try {
      const r = await api.addActivities(b.id, [
        { period_start: start, period_end: end, category, quantity: amount, unit: meta.unit, subcategory: meta.sub ? sub || meta.sub.options[0][0] : null, notes: notes || null },
      ]);
      if (r.errors.length) setMsg({ ok: false, text: r.errors.map((x) => x.message).join("; ") });
      else {
        const saved = `${fmtQty(amount)} ${meta.unit}`;
        setMsg({ ok: true, text: `Saved ${meta.label.toLowerCase()}: ${unit === meta.unit ? saved : `${fmtQty(typed)}${/^\d/.test(unit) ? " ×" : ""} ${unit} (${saved})`}.` });
        setQuantity("");
        setNotes("");
        onSaved();
      }
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    }
    setBusy(false);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Add a bill or line item</CardTitle>
        <CardDescription>One row per bill. Each category has its own unit; switch to the next unit up if your bills run large.</CardDescription>
      </CardHeader>
      <CardContent>
        <BillPhoto
          className="mb-5"
          onRead={(r) => {
            if (r.category) { setCategory(r.category); setSub(""); }
            if (r.quantity != null && r.unit) { setQuantity(String(r.quantity)); setUnit(r.unit); }
            if (r.start && r.end) setDates([r.start, r.end]);
          }}
        />
        <form onSubmit={submit} className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="category">What is it?</Label>
            <NativeSelect id="category" className="w-full" value={category} onChange={(e) => { const c = e.target.value as Category; setCategory(c); setUnit(CATEGORIES[c].unit); setSub(""); }}>
              {SCOPE_GROUPS.map((g) => (
                <NativeSelectOptGroup key={g.scope} label={SCOPE_GROUP_LABEL[g.scope]}>
                  {g.keys.map((k) => <NativeSelectOption key={k} value={k}>{CATEGORIES[k].label}</NativeSelectOption>)}
                </NativeSelectOptGroup>
              ))}
            </NativeSelect>
            <p className="text-xs text-muted-foreground">{meta.hint}</p>
          </div>
          {meta.sub ? (
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="sub">{meta.sub.label}</Label>
              <NativeSelect id="sub" className="w-full" value={sub || meta.sub.options[0][0]} onChange={(e) => setSub(e.target.value)}>
                {meta.sub.options.map(([v, l]) => <NativeSelectOption key={v} value={v}>{l}</NativeSelectOption>)}
              </NativeSelect>
            </div>
          ) : <div className="hidden lg:col-span-2 lg:block" />}
          <div className="space-y-2">
            <Label htmlFor="start">Period start</Label>
            <Input id="start" type="date" required value={start} onChange={(e) => setDates([e.target.value, end])} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="end">Period end</Label>
            <Input id="end" type="date" required min={start} value={end} onChange={(e) => setDates([start, e.target.value])} />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="qty">Quantity</Label>
            <div className="flex items-center gap-2">
              <Input id="qty" type="number" inputMode="decimal" min={0} step="any" required value={quantity} onChange={(e) => setQuantity(e.target.value)} />
              <UnitSelect id="unit" category={category} unit={unit} onChange={setUnit} />
            </div>
            <BaseUnitHint category={category} quantity={quantity} unit={unit} />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="notes">Note <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <Input id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Jan hydro bill" />
          </div>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-4">
            <Button type="submit" disabled={busy || quantity === ""}>
              {busy && <Loader2 className="animate-spin" aria-hidden />} Save
            </Button>
            <p role="status" className={msg?.ok ? "text-sm text-moss" : "text-sm text-destructive"}>{msg?.text}</p>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

// Written without the thousands comma, which would split a CSV cell.
const CSV_BIG_UNITS = Object.values(NEXT_UNIT_UP).map((u) => u.replace(",", "")).join(", ");

function CsvUpload({ b, onSaved }: { b: Business; onSaved: () => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<Error | null>(null);

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    const file = ref.current?.files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const r = await api.uploadCsv(b.id, file);
      setResult(r);
      if (r.imported) onSaved();
    } catch (err) {
      setError(err as Error);
    }
    setBusy(false);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Upload a year of bills at once</CardTitle>
        <CardDescription>
          UTF-8 CSV with a header row. Bad rows are listed and skipped; good rows still import.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <a href="/ac0rn-template.csv" download className={buttonVariants({ variant: "outline" })}>
            <Download aria-hidden /> Download template
          </a>
          <p className="tabular text-xs text-muted-foreground">period_start, period_end, category, quantity, unit, subcategory, notes</p>
        </div>
        <p className="text-xs text-muted-foreground">
          The unit column takes each category&apos;s own unit, or the next unit up for big bills (1,000 times larger):{" "}
          <span className="tabular">{CSV_BIG_UNITS}</span>.
        </p>
        <form onSubmit={upload} className="flex flex-wrap items-end gap-3">
          <div className="space-y-2">
            <Label htmlFor="csv">CSV file</Label>
            <Input id="csv" ref={ref} type="file" accept=".csv,text/csv" required className="max-w-sm" />
          </div>
          <Button type="submit" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Upload aria-hidden />} Upload
          </Button>
        </form>
        {error && <ErrorState error={error} title="Upload failed" />}
        {result && (
          <div role="status" className="space-y-3">
            <p className="text-sm">
              <strong className="text-moss">{result.imported} rows imported.</strong>{" "}
              {result.errors.length > 0 && <span className="text-destructive">{result.errors.length} rows skipped:</span>}
            </p>
            {result.errors.length > 0 && (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-20">Row</TableHead>
                    <TableHead>Problem</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {result.errors.map((er) => (
                    <TableRow key={er.row + er.message}>
                      <TableCell className="tabular">{er.row}</TableCell>
                      <TableCell className="whitespace-normal text-destructive">{er.message}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ActivityList({ b, acts }: { b: Business; acts: Activity[] }) {
  if (!acts.length) return null;
  const sorted = [...acts].sort((x, y) => y.period_start.localeCompare(x.period_start));
  return (
    <Card>
      <CardHeader>
        <CardTitle>Entered so far</CardTitle>
        <CardDescription>
          {acts.length} rows, {fmt(acts.reduce((s, a) => s + a.kg_co2e, 0) / 1000, 1)} t CO₂e
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="max-h-96 overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Period</TableHead>
                <TableHead>Category</TableHead>
                <TableHead className="text-right">Quantity</TableHead>
                <TableHead className="text-right">kg CO₂e</TableHead>
                <TableHead>Source</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="tabular text-xs">{a.period_start} to {a.period_end}</TableCell>
                  <TableCell>
                    {CATEGORIES[a.category]?.label ?? a.category}
                    {a.subcategory && <span className="text-xs text-muted-foreground"> ({a.subcategory})</span>}
                  </TableCell>
                  <TableCell className="text-right tabular">{fmt(a.quantity)} {a.unit}</TableCell>
                  <TableCell className="text-right tabular">{fmt(a.kg_co2e)}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{a.source}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <Link href={`/b/${b.id}`} className={buttonVariants()}>
          See your dashboard
        </Link>
      </CardContent>
    </Card>
  );
}
