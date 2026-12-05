"use client";

import { useState } from "react";
import { useSession } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { ErrorState } from "@/components/app/error-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { recoverBrowserBuilding } from "@/lib/api";
import { browserBuildings } from "@/lib/mock";
import { useLoad } from "@/lib/use-load";

export function BrowserRecovery() {
  const { session } = useSession();
  return session ? <RecoveryForm key={session.id} getToken={() => session.getToken()} /> : null;
}

function RecoveryForm({ getToken }: { getToken: () => Promise<string | null> }) {
  const router = useRouter();
  const { data } = useLoad(async () => browserBuildings(), "browser-buildings");
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error>();
  if (!data?.length) return null;
  const building = data.find(({ id }) => id === selected);

  async function recover() {
    if (!building || busy) return;
    setBusy(true);
    setError(undefined);
    try {
      const saved = await recoverBrowserBuilding(building, getToken);
      router.push(`/b/${saved.id}`);
    } catch (error) {
      setError(error instanceof Error ? error : new Error("Please try again."));
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Recover a building from this browser</CardTitle>
        <CardDescription>Choose a building you own to copy it and its activity records to your account. Each building is copied once. After recovery, add new bills to the account copy.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        <div className="flex flex-wrap gap-2">
          <NativeSelect className="min-w-0 max-w-full" aria-label="Building to recover" value={selected} onChange={(e) => setSelected(e.target.value)} disabled={busy}>
            <NativeSelectOption value="">Choose a building</NativeSelectOption>
            {data.map(({ id, business }) => <NativeSelectOption key={id} value={id}>{business.name}</NativeSelectOption>)}
          </NativeSelect>
          <Button type="button" onClick={recover} disabled={!building || busy}>{busy ? "Recovering…" : "Copy to my account"}</Button>
        </div>
        {error && <ErrorState error={error} title="Couldn't recover this building" />}
      </CardContent>
    </Card>
  );
}
