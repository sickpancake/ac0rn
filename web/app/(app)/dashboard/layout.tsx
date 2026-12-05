import type { Metadata } from "next";
import { clerkEnabled } from "@/lib/api";
import { DashboardNav } from "./nav";
import { DashboardSession } from "./session";

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s · Ac0rn" } };

// shortcut: a fixed layer hides the site header/footer the (app) layout draws. Drop `fixed inset-0` once the dashboard
// has a route group of its own (it needs the (app) layout's ClerkProvider, so it can't simply move out).
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const dashboard = (
    <div className="matte fixed inset-0 z-50 flex flex-col text-foreground md:flex-row">
      <DashboardNav />
      <div id="dashboard" className="min-w-0 flex-1 overflow-y-auto">{children}</div>
    </div>
  );
  return clerkEnabled ? <DashboardSession>{dashboard}</DashboardSession> : dashboard;
}
