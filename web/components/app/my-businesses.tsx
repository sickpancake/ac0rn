"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { api } from "@/lib/api";
import { MODE_LABEL } from "@/lib/categories";
import { useLoad } from "@/lib/use-load";

/** Quick links back to the caller's businesses. Silent when signed out or the API is down. */
export function MyBusinesses() {
  const { data } = useLoad(() => api.businesses(), "");
  if (!data?.length) return null;
  return (
    <div className="mt-8">
      <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Your buildings</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {data.map((b) => (
          <li key={b.id}>
            <Link href={`/b/${b.id}`} className="group inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-sm outline-none hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50">
              {b.name}
              <span className="text-xs text-muted-foreground">{MODE_LABEL[b.mode]}</span>
              <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
