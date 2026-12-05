import type { ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const CONTACT_EMAIL = "jasonli20212022@gmail.com";
export const LAST_UPDATED = "December 5, 2026";

type SectionLink = { id: string; title: string };

export function LegalPage({
  kicker,
  title,
  intro,
  summary,
  sections,
  children,
}: {
  kicker: string;
  title: string;
  intro: ReactNode;
  summary?: string[];
  sections?: SectionLink[];
  children: ReactNode;
}) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
      <p className="font-mono text-xs uppercase tracking-wider text-white/50">{kicker}</p>
      <h1 className="mt-3 text-4xl font-medium tracking-tight text-balance text-white sm:text-5xl">{title}</h1>
      <p className="mt-3 text-sm text-white/45">Last updated {LAST_UPDATED}</p>

      <div className="mt-6 max-w-prose space-y-3 text-base leading-relaxed text-pretty text-white/75 sm:text-lg">
        {intro}
      </div>

      {summary && summary.length > 0 && (
        <aside aria-label="Summary" className="glass mt-8 rounded-xl p-5 sm:p-6">
          <p className="font-mono text-xs uppercase tracking-wider text-white/50">At a glance</p>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed text-white/85">
            {summary.map((item) => (
              <li key={item} className="flex gap-2.5">
                <span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-white/50" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </aside>
      )}

      {sections && sections.length > 0 && (
        <nav aria-label="On this page" className="mt-8 border-t border-white/10 pt-5">
          <p className="font-mono text-xs uppercase tracking-wider text-white/45">On this page</p>
          <ol className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/65">
            {sections.map((section, index) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="inline-flex items-baseline gap-1.5 transition hover:text-white focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                >
                  <span className="font-mono text-[11px] text-white/35">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="underline decoration-white/20 underline-offset-4 hover:decoration-white">
                    {section.title}
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
      )}

      <div className="mt-12 space-y-12">{children}</div>
    </main>
  );
}

export function Section({
  id,
  number,
  title,
  children,
}: {
  id: string;
  number?: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-20 border-t border-white/10 pt-7">
      <div className="flex items-baseline gap-3">
        {number && <span aria-hidden className="font-mono text-xs text-white/40">[{number}]</span>}
        <h2 id={`${id}-h`} className="text-xl font-medium tracking-tight text-white sm:text-2xl">
          {title}
        </h2>
      </div>
      <div className="mt-4 space-y-4 text-[15px] leading-relaxed text-pretty text-white/75 [&_a]:text-white [&_a]:underline [&_a]:decoration-white/30 [&_a]:underline-offset-4 [&_a:hover]:decoration-white [&_p]:max-w-prose [&_strong]:font-medium [&_strong]:text-white [&_ul]:max-w-prose [&_ul]:list-disc [&_ul]:space-y-2.5 [&_ul]:pl-5 [&_ul]:marker:text-white/35">
        {children}
      </div>
    </section>
  );
}

export function Callout({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg border border-white/15 bg-white/[0.03] px-4 py-3.5 text-sm leading-relaxed text-white/80">
      {children}
    </div>
  );
}

/** Responsive data table: stacked cards on narrow screens, full table from md up. */
export function InfoTable({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="my-5">
      <div className="space-y-3 md:hidden">
        {rows.map((r, i) => (
          <div key={i} className="rounded-lg border border-white/10 bg-white/[0.02] p-4 text-sm">
            <div className="font-medium text-white">{r[0]}</div>
            <dl className="mt-3 space-y-2.5 border-t border-white/10 pt-3">
              {r.slice(1).map((c, j) => (
                <div key={j} className="space-y-0.5">
                  <dt className="font-mono text-[11px] uppercase tracking-wider text-white/45">{head[j + 1]}</dt>
                  <dd className="leading-relaxed text-white/75">{c}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>

      <div className="hidden overflow-hidden rounded-lg border border-white/10 bg-white/[0.02] md:block">
        <Table className="text-sm">
          <TableHeader>
            <TableRow className="border-white/10 hover:bg-transparent">
              {head.map((h) => (
                <TableHead
                  key={h}
                  className="px-4 py-3 text-xs font-medium whitespace-normal align-bottom text-white/55"
                >
                  {h}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r, i) => (
              <TableRow key={i} className="border-white/10 hover:bg-white/[0.02]">
                {r.map((c, j) => (
                  <TableCell
                    key={j}
                    className={`px-4 py-3 leading-relaxed whitespace-normal align-top ${
                      j === 0 ? "font-medium text-white" : "text-white/75"
                    }`}
                  >
                    {c}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

export const Mail = () => <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;
