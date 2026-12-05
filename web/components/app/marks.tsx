// The landing page's small vocabulary, for the app: "+" registration marks, "[01]" index labels on a hairline,
// two-tone titles and hairline stat cells. Kept free of client code so any page can use them.
import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A "+" registration mark, like the ones printed where trim lines cross. */
export function Plus({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg aria-hidden viewBox="0 0 11 11" style={style} className={cn("size-[11px] text-white/60", className)}>
      <path d="M5.5 0v11M0 5.5h11" stroke="currentColor" />
    </svg>
  );
}

const CORNERS = [["0%", "0%"], ["100%", "0%"], ["0%", "100%"], ["100%", "100%"]];

/** "+" marks centred on the four corners of the (positioned) parent. */
export function Corners() {
  return CORNERS.map(([left, top]) => <Plus key={left + top} style={{ left, top }} className="absolute -translate-x-1/2 -translate-y-1/2" />);
}

const two = (n: number) => String(n).padStart(2, "0");

/** The small monospace index: [01]. */
export function Index({ n, className }: { n: number; className?: string }) {
  return <span aria-hidden className={cn("font-mono text-[11px] text-white/35", className)}>[{two(n)}]</span>;
}

/** Section label on a hairline: "[01] Top cuts ——————— +". Pass `as="h2"` where it is the section's only heading. */
export function SectionLabel({ n, children, as: Tag = "p", id, className }: { n: number; children: ReactNode; as?: "p" | "h2"; id?: string; className?: string }) {
  return (
    <Tag id={id} className={cn("flex items-center gap-3 font-mono text-[11px] font-normal tracking-normal text-white/40", className)}>
      <span aria-hidden>[{two(n)}]</span>
      <span className="text-white/75">{children}</span>
      <span aria-hidden className="relative h-px flex-1 bg-white/10">
        <Plus className="absolute top-1/2 right-0 translate-x-1/2 -translate-y-1/2" />
      </span>
    </Tag>
  );
}

/** Two-tone page title: the first line in full white, the second fainter. */
export function PageTitle({ children, sub, className }: { children: ReactNode; sub?: ReactNode; className?: string }) {
  return (
    <h1 className={cn("text-[clamp(1.9rem,3.6vw,3rem)] leading-[1.05] font-medium tracking-[-0.03em] text-balance", className)}>
      {children}
      {sub && <span className="block text-white/40">{sub}</span>}
    </h1>
  );
}

/** A row of hairline cells with "+" marks where the lines cross, for the headline numbers. */
export function StatRow({ children, className, ...rest }: { children: ReactNode; className?: string } & React.ComponentProps<"section">) {
  return (
    <section {...rest} className={cn("grid border-y border-white/10 [&>*]:min-w-0 [&>*]:border-white/10 [&>*+*]:border-t", className)}>
      {children}
    </section>
  );
}

type Toggle = { open: boolean; onToggle: () => void; controls: string; hint: string };

/**
 * One cell of a StatRow: a big light number, its unit fainter, an indexed label and a note. Children replace the number.
 * With `toggle` the whole cell is a button that opens or closes the panel it names.
 */
export function StatCell({ n, label, value, unit, note, children, className, toggle }: { n: number; label: ReactNode; value?: ReactNode; unit?: string; note?: ReactNode; children?: ReactNode; className?: string; toggle?: Toggle }) {
  const Tag = toggle ? "button" : "div";
  // A long number shrinks to fit its cell instead of running into the next one. A character is about 0.56em wide
  // and the unit is set at 0.36 of the size, so the cell's width (100cqw) over that count is the largest size that fits.
  const chars = (typeof value === "string" || typeof value === "number" ? String(value).length : 6) + (unit ? 0.36 * (unit.length + 1.5) : 0);
  const fit = `min(clamp(2.4rem, 4.2vw, 3.6rem), ${(100 / (chars * 0.56)).toFixed(1)}cqw)`;
  return (
    <Tag
      {...(toggle ? { type: "button" as const, onClick: toggle.onToggle, "aria-expanded": toggle.open, "aria-controls": toggle.controls } : {})}
      className={cn(
        "@container relative flex min-w-0 flex-col justify-between gap-6 px-1 py-6 text-left sm:px-6",
        toggle && "group cursor-pointer outline-none transition-colors hover:bg-white/[0.04] focus-visible:bg-white/[0.06]",
        toggle?.open && "bg-white/[0.04]",
        className,
      )}
    >
      <Corners />
      {children ?? (
        <p style={{ fontSize: fit }} className="leading-none font-light tracking-[-0.05em] whitespace-nowrap tabular-nums">
          {value}
          {unit && <span className="ml-1.5 text-[0.36em] tracking-[-0.01em] text-white/40">{unit}</span>}
        </p>
      )}
      <div>
        <p className="flex gap-3 text-sm">
          <Index n={n} className="leading-5" />
          <span className="text-white/85">{label}</span>
        </p>
        {note && <p className="mt-1 pl-[2.6rem] text-sm text-white/45">{note}</p>}
        {toggle && (
          <p className="mt-3 pl-[2.6rem] text-sm text-white underline decoration-white/30 underline-offset-4 group-hover:decoration-white">
            {toggle.open ? "Hide" : toggle.hint} <span aria-hidden>{toggle.open ? "↑" : "↓"}</span>
          </p>
        )}
      </div>
    </Tag>
  );
}
