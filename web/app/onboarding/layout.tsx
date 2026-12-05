import type { Metadata } from "next";

export const metadata: Metadata = { title: "Add your building" };

// shortcut: like the dashboard, a fixed layer hides the site header/footer the root layout draws, so the funnel has one
// job on screen. Drop `fixed inset-0` once the root layout is bare (route groups).
export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return <div className="matte fixed inset-0 z-50 flex flex-col overflow-y-auto text-foreground">{children}</div>;
}
