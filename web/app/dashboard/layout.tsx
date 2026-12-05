import type { Metadata } from "next";
import { DashboardNav } from "./nav";

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s · ac0rn" } };

// shortcut: a fixed layer hides the site header/footer the root layout draws; drop `fixed inset-0` once the root layout is bare (route groups).
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="dark matte fixed inset-0 z-50 flex flex-col bg-background text-foreground md:flex-row">
      <DashboardNav />
      <div id="dashboard" className="min-w-0 flex-1 overflow-y-auto">{children}</div>
    </div>
  );
}
