import { Suspense } from "react";
import type { Metadata } from "next";
import { Dashboard } from "./dashboard";
import { PageSkeleton } from "@/components/app/page-skeleton";

export const metadata: Metadata = { title: "Dashboard" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}
