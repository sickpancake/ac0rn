import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Funnel } from "./funnel";

// The funnel reads the step from the URL and a draft from sessionStorage, so it renders in the browser only.
export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 flex-col" aria-busy="true" aria-label="Loading">
          <div className="h-14 shrink-0 border-b bg-sidebar" />
          <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-4 sm:p-6 lg:p-8">
            <Skeleton className="h-9 w-64" />
            <Skeleton className="min-h-80 flex-1" />
          </div>
        </div>
      }
    >
      <Funnel />
    </Suspense>
  );
}
