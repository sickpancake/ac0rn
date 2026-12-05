"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertDialog } from "@base-ui/react/alert-dialog";
import { Loader2, Trash2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { api } from "@/lib/api";
import type { Business } from "@/lib/contracts";
import { cn } from "@/lib/utils";

/** "Delete building" with a confirmation: it removes the building and all its bills, and there is no undo. */
export function DeleteBuilding({ b }: { b: Business }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function remove() {
    setBusy(true);
    setProblem(null);
    try {
      await api.deleteBusiness(b.id);
      router.push("/dashboard");
    } catch (err) {
      setProblem((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger className="ml-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[11px] text-white/40 outline-none transition hover:text-destructive focus-visible:ring-3 focus-visible:ring-ring/50">
        <Trash2 className="size-3" aria-hidden /> Delete building
      </AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm" />
        <AlertDialog.Popup className="fixed top-1/2 left-1/2 z-50 w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-white/15 bg-black p-6 outline-none">
          <AlertDialog.Title className="text-lg font-medium">Delete {b.name}?</AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-sm text-muted-foreground">
            This removes the building and every bill entered for it. It can&apos;t be undone. If it is your only building, the demo buildings come back.
          </AlertDialog.Description>
          {problem && <p role="alert" className="mt-3 text-sm text-destructive">{problem}</p>}
          <div className="mt-6 flex justify-end gap-2">
            <AlertDialog.Close disabled={busy} className={cn(buttonVariants({ variant: "outline" }))}>Cancel</AlertDialog.Close>
            <Button variant="destructive" disabled={busy} onClick={remove}>
              {busy && <Loader2 className="animate-spin" aria-hidden />} Delete building
            </Button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
