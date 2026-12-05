import type { ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const CONTACT_EMAIL = "jasonli20212022@gmail.com";
export const LAST_UPDATED = "December 5, 2026";

export function LegalPage({ kicker, title, intro, children }: { kicker: string; title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
      <p className="text-xs font-medium uppercase tracking-[0.2em] text-ember">{kicker}</p>
      <h1 className="mt-3 text-4xl font-medium text-balance sm:text-5xl">{title}</h1>
      <p className="mt-3 text-sm text-muted-foreground">Last updated: {LAST_UPDATED}</p>
      <div className="mt-6 max-w-prose space-y-3 text-lg text-pretty text-muted-foreground">{intro}</div>
      <div className="mt-12 space-y-10">{children}</div>
    </main>
  );
}

export function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-20 border-t pt-6">
      <h2 id={`${id}-h`} className="text-2xl font-medium">{title}</h2>
      <div className="mt-4 max-w-prose space-y-3 text-pretty [&_a]:underline [&_a]:underline-offset-2 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
        {children}
      </div>
    </section>
  );
}

/** Small text table that wraps on phones instead of scrolling the page sideways. */
export function InfoTable({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="my-4 rounded-lg border">
      <Table className="text-sm">
        <TableHeader>
          <TableRow>{head.map((h) => <TableHead key={h} className="whitespace-normal align-bottom">{h}</TableHead>)}</TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r, i) => (
            <TableRow key={i}>{r.map((c, j) => <TableCell key={j} className="whitespace-normal align-top">{c}</TableCell>)}</TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export const Mail = () => <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;
