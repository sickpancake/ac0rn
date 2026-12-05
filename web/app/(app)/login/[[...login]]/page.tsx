import { SignIn } from "@clerk/nextjs";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import { clerkEnabled } from "@/lib/api";
import { APP_HOME } from "@/lib/app-url";

export const metadata = { title: "Sign in" };

export default function SignInPage() {
  if (!clerkEnabled) redirect(APP_HOME); // demo mode has no login
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-16">
      <Suspense>
        <SignIn />
      </Suspense>
      <p className="max-w-sm text-center text-xs text-muted-foreground">
        By continuing you agree to the{" "}
        <Link href="/terms" className="underline underline-offset-2">terms of service</Link> and{" "}
        <Link href="/privacy" className="underline underline-offset-2">privacy policy</Link>.
      </p>
    </main>
  );
}
