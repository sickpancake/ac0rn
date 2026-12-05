"use client";
import { useRef, useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { readBillText, type BillReading } from "@/lib/bill-photo";
import { cn } from "@/lib/utils";

/**
 * Beta: take or choose a photo of a hydro or gas bill and fill the form from it. The text is read in the browser
 * (Tesseract, served from /ocr), so the photo is never uploaded. Nothing is saved until the person checks and saves.
 */
export function BillPhoto({ onRead, className }: { onRead: (r: BillReading) => void; className?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function read(file: File) {
    setBusy(0);
    setMsg(null);
    try {
      const { createWorker } = await import("tesseract.js");
      const at = `${window.location.origin}/ocr`;
      const worker = await createWorker("eng", 1, {
        workerPath: `${at}/worker.min.js`,
        corePath: at,
        langPath: at,
        logger: (m) => m.status === "recognizing text" && setBusy(Math.round(m.progress * 100)),
      });
      try {
        const { data } = await worker.recognize(file);
        const r = readBillText(data.text);
        if (r.quantity == null) setMsg({ ok: false, text: "Couldn't find the amount used on that photo. Try a sharper, straight-on photo, or type it in." });
        else {
          onRead(r);
          setMsg({ ok: true, text: `Read ${r.quantity.toLocaleString("en-CA")} ${r.unit}${r.start ? ` for ${r.start} to ${r.end}` : ""}. Check it against your bill before you save.` });
        }
      } finally {
        await worker.terminate();
      }
    } catch {
      setMsg({ ok: false, text: "Couldn't read that photo. Try again, or type the amount in." });
    }
    setBusy(null);
    if (input.current) input.current.value = "";
  }

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <label className={cn(buttonVariants({ variant: "outline", size: "sm" }), "cursor-pointer has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/50", busy != null && "pointer-events-none opacity-50")}>
          {busy != null ? <Loader2 className="animate-spin" aria-hidden /> : <Camera aria-hidden />}
          {busy != null ? `Reading your bill… ${busy}%` : "Read from a photo"}
          <input ref={input} type="file" accept="image/*" className="sr-only" disabled={busy != null} onChange={(e) => { const f = e.target.files?.[0]; if (f) read(f); }} />
        </label>
        <Badge variant="outline">Beta</Badge>
        <span className="text-xs text-muted-foreground">Hydro and gas bills. The photo is read on your device and never uploaded.</span>
      </div>
      <p role="status" className={cn("text-xs", msg?.ok ? "text-moss" : "text-destructive")}>{msg?.text}</p>
    </div>
  );
}
