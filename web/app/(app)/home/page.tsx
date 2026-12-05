import Link from "next/link";
import { ArrowRight, Building2, FileSpreadsheet, ListOrdered } from "lucide-react";
import CountUp from "@/components/CountUp";
import { Map } from "@/components/app/map";
import { MyBusinesses } from "@/components/app/my-businesses";
import { StartButton } from "@/components/app/start-button";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const FACTS = [
  { big: "2019", text: "Oakville declared a climate emergency on 24 June 2019. Town operations aim for net zero by 2050." },
  { big: "−40%", text: "Canada's 2030 target, 40–45% below 2005, on the way to net zero by 2050, which is now law." },
  { big: "50k ft²", text: "Ontario already makes buildings this size report energy and water every year by July 1 (O. Reg. 506/18)." },
];

const STEPS = [
  { icon: Building2, title: "Pick your building", text: "Click it on the 2.5D map. We prefill floor area from the town's footprint and height data." },
  { icon: FileSpreadsheet, title: "Add your bills", text: "Hydro, Enbridge, fuel, waste and supplier spend. Type them in or upload one CSV." },
  { icon: ListOrdered, title: "Cut what pays first", text: "Scope 1, 2 and 3 with federal factors, a peer benchmark, and actions ranked by dollars per tonne." },
];

export default function Home() {
  return (
    <main>
      <section className="mx-auto grid max-w-6xl gap-10 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:pt-20">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-ember">Oakville, Ontario · Scope 1, 2 &amp; 3</p>
          <h1 className="mt-4 text-[2.6rem] leading-[1.02] font-medium text-balance sm:text-6xl">
            Every building in Oakville has a carbon number. <em className="text-primary">Find yours.</em>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted-foreground text-pretty">
            ac0rn turns your hydro, gas and supplier bills into emissions using Government of Canada factors, puts your
            building on a map of the whole town, and ranks the cuts that pay for themselves first.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <StartButton className={cn(buttonVariants({ size: "lg" }), "h-11 px-5 text-base")}>
              Add your building <ArrowRight aria-hidden />
            </StartButton>
            <Link href="/methodology" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 px-5 text-base")}>
              How we calculate
            </Link>
          </div>
          <MyBusinesses />
        </div>

        <figure className="relative">
          <div className="relative aspect-[4/3.4] overflow-hidden rounded-2xl border bg-[radial-gradient(ellipse_at_30%_20%,color-mix(in_oklch,var(--ember)_18%,transparent),transparent_60%),linear-gradient(var(--muted),var(--muted))] shadow-[0_30px_60px_-30px_color-mix(in_oklch,var(--foreground)_35%,transparent)]">
            <div aria-hidden className="absolute inset-0 bg-[linear-gradient(var(--border)_1px,transparent_1px),linear-gradient(90deg,var(--border)_1px,transparent_1px)] bg-[size:28px_28px] opacity-60" />
            <Map className="absolute inset-0 size-full" />
          </div>
          <figcaption className="mt-4 inline-block rounded-xl border bg-card px-4 py-3 shadow-sm">
            <span className="block font-mono text-2xl font-semibold tabular">
              <CountUp to={71624} separator="," duration={1.6} />
            </span>
            <span className="text-xs text-muted-foreground">Oakville buildings, coloured by estimated CO₂</span>
          </figcaption>
        </figure>
      </section>

      <section aria-labelledby="why" className="border-y bg-card">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 id="why" className="max-w-2xl text-3xl font-medium text-balance sm:text-4xl">
            The targets are set. Small businesses were never given the tools.
          </h2>
          <dl className="mt-10 grid gap-8 sm:grid-cols-3">
            {FACTS.map((f) => (
              <div key={f.big} className="border-t-2 border-foreground pt-4">
                <dt className="font-mono text-4xl font-semibold tracking-tight">{f.big}</dt>
                <dd className="mt-2 text-sm text-muted-foreground">{f.text}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-10 max-w-2xl text-muted-foreground">
            Big buildings already have to report. Most Oakville businesses are smaller than that line and have no consultant
            budget and no idea where their carbon comes from. ac0rn works for both, and switches its dashboard to match.
          </p>
        </div>
      </section>

      <section aria-labelledby="how" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 id="how" className="text-3xl font-medium sm:text-4xl">Three steps, about ten minutes</h2>
        <ol className="mt-10 grid gap-6 sm:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="rounded-xl border bg-card p-6">
              <div className="flex items-center justify-between">
                <s.icon className="size-6 text-primary" aria-hidden />
                <span className="font-mono text-sm text-muted-foreground">0{i + 1}</span>
              </div>
              <h3 className="mt-6 text-xl font-medium">{s.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{s.text}</p>
            </li>
          ))}
        </ol>

        <div className="mt-12 grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border-2 border-dashed p-6">
            <p className="text-xs font-medium uppercase tracking-widest text-moss">Small business mode</p>
            <p className="mt-2 text-lg">Leads with tonnes, dollars saved and your three cheapest actions.</p>
          </div>
          <div className="rounded-xl border-2 border-dashed p-6">
            <p className="text-xs font-medium uppercase tracking-widest text-ember">Large property mode · 50,000+ ft²</p>
            <p className="mt-2 text-lg">Leads with intensity per m² and your Ontario EWRB reporting checklist.</p>
          </div>
        </div>
      </section>

      <section className="bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-14 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <h2 className="max-w-xl text-3xl font-medium text-balance">Start with one bill. See your building light up.</h2>
          <StartButton className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "h-11 px-5 text-base")}>
            Add your building <ArrowRight aria-hidden />
          </StartButton>
        </div>
      </section>
    </main>
  );
}
