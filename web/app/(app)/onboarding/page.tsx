"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, MapPin } from "lucide-react";
import { Map } from "@/components/app/map";
import { ErrorState } from "@/components/app/error-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { api } from "@/lib/api";
import { BUSINESS_TYPES, M2_TO_SQFT, MODE_LABEL, fmt, modeReason } from "@/lib/categories";
import type { BusinessType, Mode, SelectedBuilding } from "@/lib/contracts";

const USE_TO_TYPE: Record<string, BusinessType> = Object.fromEntries(Object.keys(BUSINESS_TYPES).map((k) => [k, k as BusinessType]));

export default function Onboarding() {
  const router = useRouter();
  const [building, setBuilding] = useState<SelectedBuilding | null>(null);
  const [name, setName] = useState("");
  const [area, setArea] = useState("");
  const [type, setType] = useState<BusinessType>("office");
  const [mode, setMode] = useState<{ mode: Mode; for: string } | { error: Error } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const areaNum = Number(area);
  const areaOk = area !== "" && areaNum > 0;

  function pick(b: SelectedBuilding) {
    setBuilding(b);
    setArea(String(Math.round(b.area_m2 * Math.max(1, b.floors))));
    if (USE_TO_TYPE[b.use]) setType(USE_TO_TYPE[b.use]);
  }

  // Ask the API which mode applies, debounced while typing.
  useEffect(() => {
    if (!areaOk) return;
    const key = `${areaNum}|${type}`;
    const t = setTimeout(() => {
      api.detect(areaNum, type).then(
        (r) => setMode({ mode: r.mode, for: key }),
        (e: Error) => setMode({ error: e }),
      );
    }, 300);
    return () => clearTimeout(t);
  }, [areaNum, areaOk, type]);

  const detected = mode && "mode" in mode && mode.for === `${areaNum}|${type}` ? mode.mode : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const b = await api.createBusiness({
        name: name.trim(),
        business_type: type,
        building_id: building?.id ?? null,
        floor_area_m2: areaNum,
        lng: building?.lng ?? null,
        lat: building?.lat ?? null,
      });
      router.push(`/b/${b.id}/data`);
    } catch (err) {
      setError(err as Error);
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto grid w-full max-w-6xl flex-1 gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[1.3fr_1fr]">
      <section aria-labelledby="map-h" className="flex flex-col">
        <h1 id="map-h" className="text-3xl font-medium sm:text-4xl">Find your building</h1>
        <p className="mt-2 text-muted-foreground">Zoom in and click your building. We&apos;ll read its footprint and floors from town data.</p>
        <div className="relative mt-6 min-h-[360px] flex-1 overflow-hidden rounded-xl border bg-muted lg:min-h-[520px]">
          <Map className="absolute inset-0 size-full" selectedId={building?.id ?? null} onSelect={pick} />
        </div>
        <p className="mt-3 flex items-center gap-2 text-sm" aria-live="polite">
          <MapPin className="size-4 text-ember" aria-hidden />
          {building ? (
            <span>
              Building <span className="font-mono">{building.id}</span> · {fmt(building.area_m2)} m² footprint × {building.floors}{" "}
              {building.floors === 1 ? "floor" : "floors"}
            </span>
          ) : (
            <span className="text-muted-foreground">No building picked. You can also type your floor area.</span>
          )}
        </p>
      </section>

      <section aria-labelledby="form-h" className="lg:pt-14">
        <form onSubmit={submit} className="space-y-6 rounded-xl border bg-card p-6">
          <h2 id="form-h" className="text-xl font-medium">About your business</h2>

          <div className="space-y-2">
            <Label htmlFor="name">Business or property name</Label>
            <Input id="name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Kerr Street Bakery" autoComplete="organization" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="area">Floor area (m²)</Label>
            <Input id="area" type="number" inputMode="decimal" min={1} step="any" required value={area} onChange={(e) => setArea(e.target.value)} aria-describedby="area-hint" />
            <p id="area-hint" className="text-xs text-muted-foreground">
              {areaOk ? `≈ ${fmt(areaNum * M2_TO_SQFT)} sq ft. ` : ""}
              {building ? "Prefilled from footprint × floors. Edit if you only use part of the building." : "All floors you occupy."}
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="type">Business type</Label>
            <NativeSelect id="type" value={type} onChange={(e) => setType(e.target.value as BusinessType)} className="w-full">
              {Object.entries(BUSINESS_TYPES).map(([k, v]) => (
                <NativeSelectOption key={k} value={k}>
                  {v}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>

          <div className="rounded-lg bg-muted p-4" aria-live="polite">
            <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Dashboard mode</p>
            {!areaOk ? (
              <p className="mt-1 text-sm text-muted-foreground">Enter a floor area to see which view you get.</p>
            ) : mode && "error" in mode ? (
              <p className="mt-1 text-sm text-destructive">Couldn&apos;t check the mode: {mode.error.message}</p>
            ) : detected ? (
              <>
                <Badge className={detected === "large_property" ? "mt-2 bg-ember text-white" : "mt-2 bg-moss text-white"}>{MODE_LABEL[detected]}</Badge>
                <p className="mt-2 text-sm">{modeReason(detected, areaNum, type)}</p>
              </>
            ) : (
              <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden /> Checking…
              </p>
            )}
          </div>

          {error && <ErrorState error={error} title="Couldn't create your business" />}

          <Button type="submit" size="lg" className="h-11 w-full text-base" disabled={submitting || !areaOk || !name.trim()}>
            {submitting ? <Loader2 className="animate-spin" aria-hidden /> : null}
            Create and add data <ArrowRight aria-hidden />
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            By continuing you agree to our <Link href="/terms" className="underline underline-offset-2">Terms</Link> and{" "}
            <Link href="/privacy" className="underline underline-offset-2">Privacy Policy</Link>.
          </p>
        </form>
      </section>
    </main>
  );
}
