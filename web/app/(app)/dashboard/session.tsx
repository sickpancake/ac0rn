"use client";

import { useSession } from "@clerk/nextjs";
import { Fragment } from "react";
import { PageSkeleton } from "@/components/app/page-skeleton";
import { APP_SIGN_IN_URL } from "@/lib/app-url";

export function DashboardSession({ children }: { children: React.ReactNode }) {
  const { isLoaded, session } = useSession();

  if (!isLoaded) return <PageSkeleton />;
  if (!session) return <a className="mx-auto my-8 underline" href={APP_SIGN_IN_URL}>Sign in to load your dashboard</a>;
  return <Fragment key={session.id}>{children}</Fragment>;
}
