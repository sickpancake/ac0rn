import Link from "next/link";
import { Logo } from "@/components/app/logo";

const link = "underline decoration-white/30 underline-offset-4 hover:decoration-white";

// No Clerk here: these pages are also served on the landing host, which never runs Clerk.
// "dark" switches the site's theme colours, so the pages' own styles read on black like the landing.
export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="page-black dark flex flex-1 flex-col bg-black text-foreground">
      <header className="mx-auto flex w-full max-w-3xl items-center px-4 pt-6 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-md font-[family-name:var(--font-host-grotesk)] font-semibold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          <Logo className="size-6 text-white" />
          Ac0rn
        </Link>
      </header>
      <div className="flex-1">{children}</div>
      <footer className="border-t border-white/10 text-sm text-white/45">
        <div className="mx-auto flex max-w-3xl flex-wrap gap-5 px-4 py-8 sm:px-6">
          <Link href="/terms" className={link}>Terms of Service</Link>
          <Link href="/privacy" className={link}>Privacy Policy</Link>
          <Link href="/privacy#cookies" className={link}>Cookies</Link>
          <a href="https://github.com/sickpancake/ac0rn" className={link}>Source on GitHub</a>
        </div>
      </footer>
    </div>
  );
}
