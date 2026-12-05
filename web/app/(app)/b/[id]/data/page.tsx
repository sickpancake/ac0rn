import { Suspense } from "react";
import type { Metadata } from "next";
import { DataEntry } from "./data-entry";
import { PageSkeleton } from "@/components/app/page-skeleton";

export const metadata: Metadata = { title: "Add data" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DataEntry />
    </Suspense>
  );
}
