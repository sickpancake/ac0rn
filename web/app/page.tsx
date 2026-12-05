import { ACORN } from "@/components/app/logo";
import { HeroDither } from "@/components/landing/hero-dither";
import { button, Corners, LandingSections } from "@/components/landing/landing-sections";
import { RevealText } from "@/components/landing/reveal-text";
import { ScrollRuler } from "@/components/landing/scroll-ruler";
import { FluidType } from "@/components/ui/fluid-type";
import { APP_HOME, APP_SIGN_IN_URL } from "@/lib/app-url";
import { clerkEnabled, usingMock } from "@/lib/api";

// Monochrome glass to match the site: steel greys (cool) and silver to white (warm).
const COLORS = ["#1b2129", "#aeb8c4", "#2b2b2b", "#ffffff"];
const MARK = { paths: [ACORN.cap, ACORN.nut] };

const meta = "absolute font-mono text-[11px] leading-relaxed text-white/40 tabular-nums";

export default function Splash() {
  const startLabel = clerkEnabled ? "Sign in to get started" : "Get started";
  return (
    <main className="page-black flex-1 bg-black font-[family-name:var(--font-host-grotesk)] text-white">
      <ScrollRuler />
      <section className="relative isolate flex min-h-svh flex-col items-center justify-center overflow-hidden px-4 py-28">
        {/* A dithered planet rising from the bottom edge: only a thin, flat cap of a huge sphere shows. */}
        <HeroDither className="absolute bottom-0 left-0 -z-10 aspect-[3/2] w-full opacity-70 [mask-image:linear-gradient(to_bottom,#000_76%,transparent)] sm:aspect-[3/1]" />

        <div aria-hidden className="pointer-events-none absolute inset-3 border border-white/10 sm:inset-5">
          <Corners />
        </div>
        <p className={`${meta} top-7 left-7 sm:top-10 sm:left-10`}>
          <span className="text-white/75">Oakville, Ontario</span>
          <br />
          43.4675° N, 79.6877° W
        </p>
        <p className={`${meta} top-7 right-7 text-right sm:top-10 sm:right-10`}>
          <span className="text-white/75">Scope 1 · 2 · 3</span>
          {/* Phones: too narrow for this line and the bottom corners, which the horizon would cover. */}
          <span className="hidden sm:inline">
            <br />
            Canadian government factors
          </span>
        </p>
        <p className={`${meta} bottom-10 left-10 hidden sm:block`}>
          <span className="text-white/75">71,624 buildings</span>
          <br />
          Town of Oakville open data
        </p>
        <p aria-hidden className={`${meta} right-10 bottom-10 hidden items-center gap-3 sm:flex`}>
          Scroll
          <span className="h-px w-10 bg-white/30" />
        </p>

        <h1 className="sr-only">Ac0rn</h1>
        <div className="h-[min(46svh,32vw)] w-full max-w-5xl">
          <FluidType lines={["Ac0rn"]} mark={MARK} colors={COLORS} className="font-bold tracking-[-0.04em]" />
        </div>

        <div className="splash-rise mt-6 flex flex-wrap justify-center gap-3 [animation-delay:0.6s]">
          <a href="/onboarding" className={`${button} bg-white text-black hover:bg-white/85`}>
            {startLabel}
          </a>
          {(clerkEnabled || usingMock) && (
            <a
              href={clerkEnabled ? APP_SIGN_IN_URL : APP_HOME}
              className={`${button} border border-white/25 text-white backdrop-blur-sm hover:border-white/60`}
            >
              {clerkEnabled ? "Sign in to dashboard" : "Explore demo"}
            </a>
          )}
        </div>
        {usingMock && (
          <p className="mt-3 text-center text-sm text-white/70">Demo entries stay in this browser.</p>
        )}

        <RevealText
          as="p"
          delay={0.9}
          className="mt-8 max-w-sm text-center text-[0.95rem] leading-relaxed text-white/80"
          lines={[
            "Carbon accounting for Oakville businesses.",
            "Turn your bills into tonnes, find your building on the map, and make the cuts that pay back first.",
          ]}
        />
      </section>
      <LandingSections startLabel={startLabel} />
    </main>
  );
}
