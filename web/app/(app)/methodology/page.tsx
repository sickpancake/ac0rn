import type { Metadata } from "next";
import { FactorsTable } from "./factors-table";

export const metadata: Metadata = { title: "Methodology" };

const SECTIONS = [
  {
    h: "Scopes",
    p: [
      "Scope 1 is fuel burned on site or in your vehicles: natural gas, gasoline, diesel, propane, and refrigerant that leaks out of cooling equipment.",
      "Scope 2 is the electricity you buy. Ontario's grid is mostly nuclear and hydro, so a kWh here is far cleaner than in most of North America.",
      "Scope 3 is everything else you cause: purchased goods and services (estimated from spend), waste, freight, business travel and staff commuting.",
    ],
  },
  {
    h: "The maths",
    p: [
      "Each row you enter is quantity × emission factor = kg CO₂e. Fuels use Environment and Climate Change Canada factors with AR5 global warming potentials (CH₄ 28, N₂O 265). Refrigerants use their GWP per kg leaked.",
      "Intensity is Scope 1 + 2 per m² of floor area, the same basis Ontario's large-building benchmarks use, so the peer comparison is like for like.",
    ],
  },
  {
    h: "Two modes",
    p: [
      "Buildings of 4,645 m² (50,000 sq ft) or more, and property owners, get the large-property view: intensity first and an Ontario Energy and Water Reporting and Benchmarking (EWRB, O. Reg. 506/18) checklist, because they must report every year by July 1 through ENERGY STAR Portfolio Manager.",
      "Everyone else gets the small-business view: tonnes, dollars saved and the three cheapest actions.",
    ],
  },
  {
    h: "Ranking actions",
    p: [
      "Actions are ranked on a marginal abatement cost curve. Cost per tonne = (upfront cost ÷ lifetime − yearly savings) ÷ tonnes cut per year. Negative means the action saves money; those come first.",
      "The 2030/2050 projection applies every action with a payback of 10 years or less and compares it with Canada's path: −40% by 2030 and net zero by 2050.",
    ],
  },
];

export default function Methodology() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6">
      <p className="text-xs font-medium uppercase tracking-[0.2em] text-ember">Methodology</p>
      <h1 className="mt-3 text-4xl font-medium text-balance sm:text-5xl">How ac0rn turns bills into tonnes</h1>
      <p className="mt-4 text-lg text-muted-foreground">Plain maths, public factors, and a source on every number.</p>
      <div className="mt-12 space-y-10">
        {SECTIONS.map((s) => (
          <section key={s.h} className="grid gap-3 border-t pt-6 sm:grid-cols-[10rem_1fr]">
            <h2 className="text-xl font-medium">{s.h}</h2>
            <div className="space-y-3 text-pretty">
              {s.p.map((t) => <p key={t}>{t}</p>)}
            </div>
          </section>
        ))}
        <section className="border-t pt-6" aria-labelledby="factors">
          <h2 id="factors" className="text-xl font-medium">Emission factors</h2>
          <FactorsTable />
        </section>
      </div>
    </main>
  );
}
