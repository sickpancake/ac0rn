import Link from "next/link";
import { Logo } from "@/components/app/logo";

const link = "underline decoration-white/30 underline-offset-4 hover:decoration-white";

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex-1 bg-black font-[family-name:var(--font-host-grotesk)] text-white">
      <header className="mx-auto flex max-w-3xl items-center px-5 py-6">
        <Link href="/" className="flex items-center gap-2 rounded-md font-semibold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
          <Logo className="size-6 text-white" />
          Ac0rn
        </Link>
      </header>
      {/* Legal copy: long-form prose, so headings and lists are styled here instead of per element. */}
      <main className="mx-auto max-w-3xl px-5 pb-24 pt-10 text-[0.98rem] leading-relaxed text-white/70 [&_a]:text-white [&_a]:underline [&_a]:decoration-white/30 [&_a]:underline-offset-4 [&_h1]:font-[family-name:var(--font-host-grotesk)] [&_h1]:text-4xl [&_h1]:font-semibold [&_h1]:tracking-tight [&_h1]:text-white sm:[&_h1]:text-5xl [&_h2]:mt-12 [&_h2]:font-[family-name:var(--font-host-grotesk)] [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-white [&_li]:mt-2 [&_p]:mt-4 [&_strong]:text-white [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:pl-5">
        {children}
      </main>
      <footer className="border-t border-white/10 text-sm text-white/45">
        <div className="mx-auto flex max-w-3xl flex-wrap gap-5 px-5 py-8">
          <Link href="/terms" className={link}>Terms of service</Link>
          <Link href="/privacy" className={link}>Privacy policy</Link>
          <a href="https://github.com/sickpancake/ac0rn" className={link}>Source on GitHub</a>
        </div>
      </footer>
    </div>
  );
}
