"use client";
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { CATEGORIES, SCOPE_COLOR, SCOPE_LABEL, fmt, fmtCad, fmtT } from "@/lib/categories";
import type { Action, Footprint, Projection, Scope } from "@/lib/contracts";
import { axisDigits } from "@/lib/insights";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function ScopeSplit({ fp }: { fp: Footprint }) {
  const scopes = [1, 2, 3] as Scope[];
  const total = fp.total_t || 1;
  return (
    <div>
      <div className="flex h-4 overflow-hidden rounded-full bg-muted" role="img" aria-label={scopes.map((s) => `Scope ${s}: ${fmtT(fp.by_scope[s])} t`).join(", ")}>
        {scopes.map((s) => (
          <div key={s} style={{ width: `${(fp.by_scope[s] / total) * 100}%`, background: SCOPE_COLOR[s] }} />
        ))}
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-3">
        {scopes.map((s) => (
          <div key={s}>
            <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="size-2.5 rounded-sm" style={{ background: SCOPE_COLOR[s] }} aria-hidden />
              {SCOPE_LABEL[s]}
            </dt>
            <dd className="mt-1 tabular text-lg">
              {fmtT(fp.by_scope[s])} <span className="text-xs text-muted-foreground">t, {fmt((fp.by_scope[s] / total) * 100)}%</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const monthConfig = { t: { label: "tCO₂e", color: "var(--primary)" } } satisfies ChartConfig;
export function MonthlyChart({ fp }: { fp: Footprint }) {
  const data = fp.by_month.map((m) => ({ ...m, label: MONTHS[Number(m.month.slice(5, 7)) - 1] ?? m.month }));
  const digits = axisDigits(Math.max(0, ...fp.by_month.map((m) => m.t)));
  return (
    <ChartContainer config={monthConfig} className="aspect-auto h-56 w-full" aria-label={`Monthly emissions for ${fp.year}`} role="img">
      <BarChart data={data} margin={{ left: -12, right: 4 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} />
        <YAxis tickLine={false} axisLine={false} width={52} tickFormatter={(v: number) => fmt(v, digits)} />
        <ChartTooltip content={<ChartTooltipContent formatter={(v) => `${fmtT(Number(v))} tCO₂e`} hideIndicator />} />
        <Bar dataKey="t" fill="var(--color-t)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ChartContainer>
  );
}

export function CategoryBars({ fp }: { fp: Footprint }) {
  const max = Math.max(...fp.by_category.map((c) => c.t), 0.0001);
  return (
    <ul className="space-y-3">
      {fp.by_category.map((c) => (
        <li key={c.category}>
          <div className="flex justify-between text-sm">
            <span>{CATEGORIES[c.category]?.label ?? c.category}</span>
            <span className="tabular">
              {fmtT(c.t)} t <span className="text-xs text-muted-foreground">({fmt((c.t / (fp.total_t || 1)) * 100)}%)</span>
            </span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-muted" aria-hidden>
            <div className="h-2 rounded-full" style={{ width: `${(c.t / max) * 100}%`, background: SCOPE_COLOR[c.scope] }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Peer position as a 0-100 track: left = cleaner than peers, right = dirtier. */
export function BenchmarkGauge({ percentile }: { percentile: number }) {
  const p = Math.min(100, Math.max(0, percentile));
  return (
    <div>
      <div
        className="relative h-3 rounded-full"
        style={{ background: "linear-gradient(90deg, oklch(1 0 0 / 10%), oklch(1 0 0 / 75%))" }}
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={p}
        aria-label="Peer percentile"
      >
        <div className="absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-card bg-foreground shadow" style={{ left: `${p}%` }} />
        <div className="absolute -top-1 left-1/2 h-5 w-px bg-foreground/40" aria-hidden />
      </div>
      <div className="mt-2 flex justify-between text-xs text-muted-foreground">
        <span>Cleanest</span>
        <span>Median</span>
        <span>Highest</span>
      </div>
    </div>
  );
}

/** Marginal abatement cost curve: bar width = tonnes cut per year, height = $ per tonne (below zero saves money). */
export function MaccChart({ actions }: { actions: Action[] }) {
  const W = 800, H = 300, PAD_L = 56, PAD_B = 28, PAD_T = 12;
  const totalT = actions.reduce((s, a) => s + a.reduction_t_per_year, 0) || 1;
  // Tiny-tonnage actions can have huge $/t (Ontario's clean grid makes LED cuts small in tonnes); clip them so the rest stay readable.
  const abs = actions.map((a) => Math.abs(a.cost_per_tonne_cad)).sort((m, n) => m - n);
  const cap = Math.max(50, (abs[Math.floor(abs.length * 0.75)] ?? 0) * 2.5);
  const val = (a: Action) => Math.max(-cap, Math.min(cap, a.cost_per_tonne_cad));
  const hi = Math.max(0, ...actions.map(val));
  const lo = Math.min(0, ...actions.map(val));
  const span = hi - lo || 1;
  const y = (v: number) => PAD_T + ((hi - v) / span) * (H - PAD_T - PAD_B);
  const x = (t: number) => PAD_L + (t / totalT) * (W - PAD_L - 8);
  const starts = actions.map((_, i) => actions.slice(0, i).reduce((s, a) => s + a.reduction_t_per_year, 0));
  const ticks = [lo, lo / 2, 0, hi / 2, hi].filter((v, i, a) => a.indexOf(v) === i);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Abatement cost curve for ${actions.length} actions totalling ${fmtT(totalT)} tonnes a year. Details in the table below.`}>
      {ticks.map((v) => (
        <g key={v}>
          <line x1={PAD_L} x2={W - 8} y1={y(v)} y2={y(v)} stroke="var(--border)" strokeDasharray={v === 0 ? undefined : "3 4"} />
          <text x={PAD_L - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--muted-foreground)">
            {fmtCad(v)}
          </text>
        </g>
      ))}
      {actions.map((a, i) => {
        const x0 = x(starts[i]);
        const x1 = x(starts[i] + a.reduction_t_per_year);
        const v = val(a);
        const clipped = v !== a.cost_per_tonne_cad;
        const top = Math.min(y(v), y(0));
        const h = Math.max(1.5, Math.abs(y(v) - y(0)));
        return (
          <g key={a.id}>
            <title>{`${i + 1}. ${a.title}: ${fmtT(a.reduction_t_per_year)} t/yr at ${fmtCad(a.cost_per_tonne_cad)}/t`}</title>
            <rect x={x0 + 1} y={top} width={Math.max(2, x1 - x0 - 2)} height={h} rx={3} fill={a.cost_per_tonne_cad < 0 ? "var(--moss)" : "var(--ember)"} opacity={0.9} />
            <text x={(x0 + x1) / 2 + (clipped ? 4 : 0)} y={v < 0 ? top + h + 14 : top - 5} textAnchor={clipped ? "start" : "middle"} fontSize="12" fontWeight="600" fill="var(--foreground)">
              {x1 - x0 > 18 || clipped ? i + 1 : ""}
              {clipped && <tspan fontWeight="400" fill="var(--muted-foreground)">{` ${fmtCad(a.cost_per_tonne_cad)}/t (off scale)`}</tspan>}
            </text>
          </g>
        );
      })}
      <text x={W - 8} y={H - 6} textAnchor="end" fontSize="11" fill="var(--muted-foreground)">
        tonnes CO₂e cut per year → ({fmtT(totalT)} t total)
      </text>
    </svg>
  );
}

/** `withActions` and `actionsLabel` replace the API's own line, for the what-if switches. */
export function ProjectionChart({ p, withActions = p.with_actions_t, actionsLabel = "With actions (payback ≤ 10 yrs)" }: { p: Projection; withActions?: number[]; actionsLabel?: string }) {
  const projConfig = {
    baseline: { label: "No action", color: "var(--chart-4)" },
    actions: { label: actionsLabel, color: "var(--moss)" },
    target: { label: "Target", color: "var(--ember)" },
  } satisfies ChartConfig;
  const data = p.years.map((year, i) => ({ year, baseline: p.baseline_t[i], actions: withActions[i], target: p.target_t[i] }));
  return (
    <ChartContainer config={projConfig} className="aspect-auto h-72 w-full" role="img" aria-label={`Projection to 2050 against ${p.target_label}`}>
      <LineChart data={data} margin={{ left: -12, right: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="year" tickLine={false} axisLine={false} ticks={[2025, 2030, 2035, 2040, 2045, 2050]} />
        <YAxis tickLine={false} axisLine={false} width={44} tickFormatter={(v: number) => fmt(v)} />
        <ChartTooltip content={<ChartTooltipContent formatter={(v, name) => `${projConfig[name as keyof typeof projConfig]?.label}: ${fmtT(Number(v))} t`} />} />
        <ChartLegend content={<ChartLegendContent />} />
        <Line dataKey="baseline" stroke="var(--color-baseline)" strokeWidth={2} strokeDasharray="5 5" dot={false} />
        <Line dataKey="actions" stroke="var(--color-actions)" strokeWidth={2.5} dot={false} />
        <Line dataKey="target" stroke="var(--color-target)" strokeWidth={2} strokeDasharray="2 4" dot={false} />
      </LineChart>
    </ChartContainer>
  );
}
