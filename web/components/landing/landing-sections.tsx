import type { CSSProperties, ReactNode } from "react";
import CountUp from "@/components/CountUp";
import { ACORN } from "@/components/app/logo";
import { RevealText } from "@/components/landing/reveal-text";
import { APP_URL } from "@/lib/app-url";

export const button =
  "inline-flex h-12 items-center rounded-full px-7 text-[0.95rem] font-medium transition focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white";

const link =
  "underline decoration-white/30 underline-offset-4 transition hover:decoration-white focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white";

// A "+" registration mark, like the ones printed where trim lines cross.
function Plus({ className = "", style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg aria-hidden viewBox="0 0 11 11" style={style} className={`size-[11px] text-white/60 ${className}`}>
      <path d="M5.5 0v11M0 5.5h11" stroke="currentColor" />
    </svg>
  );
}

const CORNERS = [
  ["0%", "0%"],
  ["100%", "0%"],
  ["0%", "100%"],
  ["100%", "100%"],
];

// "+" marks centred on the four corners of the (positioned) parent.
export function Corners() {
  return CORNERS.map(([left, top]) => (
    <Plus key={left + top} style={{ left, top }} className="absolute -translate-x-1/2 -translate-y-1/2" />
  ));
}

const INDEX = [
  { id: "what", label: "What it does" },
  { id: "how", label: "How it works" },
  { id: "why", label: "Why now" },
  { id: "modes", label: "Two modes" },
];

// Section label on a hairline: "[01] What it does ——————— +".
function Label({ n }: { n: number }) {
  return (
    <p aria-hidden className="mb-10 flex items-center gap-3 font-mono text-[11px] text-white/40 sm:mb-14">
      <span>[0{n}]</span>
      <span className="text-white/75">{INDEX[n - 1].label}</span>
      <span className="relative h-px flex-1 bg-white/10">
        <Plus className="absolute top-1/2 right-0 translate-x-1/2 -translate-y-1/2" />
      </span>
    </p>
  );
}

const SCOPES = [
  { scope: "Scope 1", text: "Gas and fuel you burn on site or in your vehicles." },
  { scope: "Scope 2", text: "Electricity you buy from the grid." },
  { scope: "Scope 3", text: "Your waste, and what you buy from suppliers." },
];

// From README.md and data/README.md ("Total estimated building CO2: 0.572 Mt CO2e/yr").
const STATS = [
  { to: 71624, unit: "", label: "buildings on one map", note: "Every footprint the Town of Oakville publishes." },
  { to: 572, unit: "kt", label: "CO₂e a year from Oakville buildings", note: "Our estimate, worked out building by building." },
  { to: 10, unit: "min", label: "to your first number", note: "Pick your building and add a few bills." },
];

const STEPS = [
  {
    title: "Pick your building",
    text: "Find it on the map of Oakville. We fill in its floor area from the town's footprint and height data.",
  },
  { title: "Add your bills", text: "Hydro, Enbridge, fuel, waste and supplier spend. Type them in or upload one CSV." },
  {
    title: "Cut what pays first",
    text: "See your Scope 1, 2 and 3, how you compare with similar buildings, and every action ranked by dollars per tonne.",
  },
];

// Past to future: the line brightens from faint to full white as the deadlines get closer.
const MILESTONES = [
  { year: "2019", dot: "rgba(255,255,255,0.35)", text: "Oakville declares a climate emergency on 24 June." },
  { year: "2030", dot: "rgba(255,255,255,0.65)", text: "Canada's target: emissions 40–⁠45% below 2005." },
  { year: "2050", dot: "#ffffff", text: "Net zero for Canada, now law, and for the town's own operations." },
];

const wrap = "mx-auto w-full max-w-6xl px-4 sm:px-8";
const h2 = "text-[clamp(2rem,4.6vw,3.5rem)] leading-[1.04] font-medium tracking-[-0.03em] text-balance";

// A hairline cell with "+" marks on its corners, so marks land on every crossing of a grid of cells.
function Cell({ className = "", children }: { className?: string; children: ReactNode }) {
  return (
    <div className={`relative border-white/10 ${className}`}>
      <Corners />
      {children}
    </div>
  );
}

export function LandingSections() {
  return (
    // The app styles h1–h3 in Fraunces; the landing stays in the hero's Host Grotesk.
    <div className="[&_:is(h2,h3)]:[font-family:inherit]">
      <nav aria-label="On this page" className="border-b border-white/10">
        <ol className={`${wrap} grid grid-cols-2 md:grid-cols-4`}>
          {INDEX.map((s, i) => (
            <li key={s.id} className="border-white/10 md:border-l md:first:border-l-0 md:[&:not(:first-child)]:pl-6">
              <a
                href={`#${s.id}`}
                className="flex items-baseline gap-3 py-5 text-sm text-white/60 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white"
              >
                <span className="font-mono text-[11px] text-white/35">[0{i + 1}]</span>
                {s.label}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <section id="what" aria-labelledby="what-title" className={`${wrap} scroll-mt-8 pt-28 pb-24 sm:pt-36`}>
        <Label n={1} />
        <div className="grid gap-12 lg:grid-cols-[1.25fr_1fr] lg:gap-20">
          <div>
            <RevealText id="what-title" className={h2} lines={["Your bills already hold", "your carbon footprint."]} />
            <p className="mt-8 max-w-xl text-lg leading-relaxed text-white/60 text-pretty">
              Ac0rn takes the numbers on your hydro, gas, fuel, waste and supplier bills and turns them into emissions
              with Government of Canada factors. Then it ranks the cuts that save you money first. It&apos;s rules and
              arithmetic, not AI guesses, with a source for every number.
            </p>
          </div>
          <dl className="self-end">
            {SCOPES.map((s) => (
              <div key={s.scope} className="grid grid-cols-[6rem_1fr] gap-4 border-t border-white/15 py-5">
                <dt className="font-medium">{s.scope}</dt>
                <dd className="text-white/60">{s.text}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="mt-24 grid border-y border-white/10 md:grid-cols-3">
          {STATS.map((s, i) => (
            <Cell
              key={s.label}
              className={`flex flex-col gap-10 py-8 md:px-8 ${i ? "border-t md:border-t-0 md:border-l" : "md:pl-0"}`}
            >
              <p className="text-[clamp(3.5rem,6.5vw,5.75rem)] leading-none font-light tracking-[-0.05em] tabular-nums">
                <CountUp to={s.to} separator="," duration={1.6} />
                {s.unit && <span className="ml-1.5 text-[0.38em] tracking-[-0.02em] text-white/40">{s.unit}</span>}
              </p>
              <div>
                <p className="flex gap-3 text-sm">
                  <span className="font-mono text-[11px] leading-5 text-white/35">[0{i + 1}]</span>
                  <span className="text-white/85">{s.label}</span>
                </p>
                <p className="mt-1 pl-[2.6rem] text-sm text-white/45">{s.note}</p>
              </div>
            </Cell>
          ))}
        </div>
      </section>

      <section id="how" aria-labelledby="how-title" className={`${wrap} scroll-mt-8 py-24`}>
        <Label n={2} />
        <RevealText id="how-title" className={h2} lines={["Three steps.", "About ten minutes."]} />
        <ol className="mt-14 grid gap-12 md:grid-cols-3 md:gap-10">
          {STEPS.map((s, i) => (
            <li key={s.title} className="relative border-t border-white/15 pt-8">
              <Plus className="absolute top-0 left-0 -translate-x-1/2 -translate-y-1/2" />
              <span
                aria-hidden
                className="block text-7xl leading-none font-light tracking-[-0.05em] text-white/25 tabular-nums"
              >
                {i + 1}
              </span>
              <h3 className="mt-6 text-xl font-medium">{s.title}</h3>
              <p className="mt-2 max-w-xs leading-relaxed text-white/60">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="why" aria-labelledby="why-title" className="mt-12 scroll-mt-8 border-y border-white/10 py-28 sm:py-36">
        <div className={wrap}>
          <Label n={3} />
          <RevealText
            id="why-title"
            className={`${h2} max-w-3xl`}
            lines={["The targets are set.", "Small businesses were never given the tools."]}
          />

          <ol className="relative mt-20 grid gap-12 pl-8 lg:grid-cols-[11fr_20fr_0] lg:gap-0 lg:pt-10 lg:pl-0">
            <span
              aria-hidden
              className="timeline-draw absolute top-2 bottom-2 left-[5px] w-0.5 bg-[linear-gradient(to_bottom,rgba(255,255,255,0.2),#fff)] lg:top-[3px] lg:right-0 lg:bottom-auto lg:left-0 lg:h-0.5 lg:w-auto lg:bg-[linear-gradient(to_right,rgba(255,255,255,0.2),#fff)]"
            />
            {MILESTONES.map((m, i) => (
              <li
                key={m.year}
                className={`relative ${i === 2 ? "lg:w-60 lg:justify-self-end lg:text-right" : "lg:pr-8"}`}
              >
                <span
                  aria-hidden
                  style={{ background: m.dot }}
                  className={`absolute top-1.5 -left-8 size-3 rounded-full ring-4 ring-black lg:-top-[42px] ${i === 2 ? "lg:right-0 lg:left-auto" : "lg:left-0"}`}
                />
                {i === 2 && <span aria-hidden className="absolute top-5 bottom-0 -left-8 w-3 bg-black lg:hidden" />}
                <p className="text-5xl font-medium tracking-[-0.04em] tabular-nums sm:text-6xl">{m.year}</p>
                <p className={`mt-3 max-w-60 leading-relaxed text-white/60 ${i === 2 ? "lg:ml-auto" : ""}`}>{m.text}</p>
              </li>
            ))}
          </ol>

          <p className="mt-20 max-w-2xl text-lg leading-relaxed text-white/60 text-pretty">
            Big buildings in Ontario already have to report their energy every year. Most Oakville businesses are
            smaller than that, with no consultant budget and no clear idea where their carbon comes from. Ac0rn is built
            for both.
          </p>
        </div>
      </section>

      <section id="modes" aria-labelledby="modes-title" className={`${wrap} scroll-mt-8 py-28 sm:py-36`}>
        <Label n={4} />
        <RevealText
          id="modes-title"
          className={`${h2} max-w-3xl`}
          lines={["The dashboard changes", "with the size of your building."]}
        />
        <div className="mt-16 grid border-y border-white/10 md:grid-cols-2">
          <Cell className="py-10 md:pr-12">
            <h3 className="text-2xl font-medium tracking-[-0.02em]">Under 50,000 ft²</h3>
            <p className="mt-4 max-w-sm text-lg leading-relaxed text-white/60">
              Shops, offices, restaurants and workshops. You see tonnes of CO₂, the dollars you could save, and your
              three cheapest actions.
            </p>
          </Cell>
          <Cell className="border-t py-10 md:border-t-0 md:border-l md:pl-12">
            <h3 className="text-2xl font-medium tracking-[-0.02em]">50,000 ft² and over</h3>
            <p className="mt-4 max-w-sm text-lg leading-relaxed text-white/60">
              Large properties and their owners. You see emissions per m² against similar buildings, and a checklist for
              Ontario&apos;s yearly energy and water report, due July 1 (O. Reg. 506/18).
            </p>
          </Cell>
        </div>
      </section>

      <section aria-labelledby="start" className={`${wrap} flex flex-col items-center pt-16 pb-36 text-center`}>
        <svg viewBox="-50 -50 100 100" aria-hidden className="size-12">
          <path d={ACORN.cap} fill="#fff" />
          <path d={ACORN.nut} fill="rgba(255,255,255,0.5)" />
        </svg>
        <RevealText
          id="start"
          className="mt-8 text-[clamp(2.5rem,7vw,5.5rem)] leading-none font-medium tracking-[-0.04em]"
          lines={["Start with one bill."]}
        />
        <p className="mt-6 max-w-md text-lg text-balance text-white/60">
          Free and open source. Find your building and see its number.
        </p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <a href={`${APP_URL}/onboarding`} className={`${button} bg-white text-black hover:bg-white/85`}>
            Get started
          </a>
          <a
            href={`${APP_URL}/methodology`}
            className={`${button} border border-white/25 text-white hover:border-white/60`}
          >
            How we calculate
          </a>
        </div>
      </section>

      <footer className="overflow-hidden border-t border-white/10 text-sm text-white/45">
        <div className={`${wrap} flex flex-col gap-4 py-8 md:flex-row md:justify-between`}>
          <p className="max-w-2xl">
            Emission factors from Environment and Climate Change Canada. Buildings from Town of Oakville Open Data.
            Benchmarks from Ontario EWRB (OGL–Ontario).
          </p>
          <p className="flex shrink-0 flex-wrap gap-x-5 gap-y-2">
            <a href={`${APP_URL}/methodology`} className={link}>
              Methodology
            </a>
            <a href="https://github.com/sickpancake/ac0rn" className={link}>
              Source on GitHub
            </a>
            <a href="/terms" className={link}>
              Terms of Service
            </a>
            <a href="/privacy" className={link}>
              Privacy Policy
            </a>
            <a href="/privacy#cookies" className={link}>
              Cookies
            </a>
            <span>MIT licence</span>
          </p>
        </div>
        {/* The wordmark runs off the bottom of the page, cut at roughly its middle. */}
        <p
          aria-hidden
          className="-mb-[0.38em] bg-[linear-gradient(to_bottom,rgba(255,255,255,0.3),rgba(255,255,255,0)_75%)] bg-clip-text text-center text-[29vw] leading-[0.9] font-semibold tracking-[-0.06em] text-transparent select-none"
        >
          Ac0rn
        </p>
      </footer>
    </div>
  );
}
