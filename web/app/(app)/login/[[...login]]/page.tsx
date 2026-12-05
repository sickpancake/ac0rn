import { SignIn } from "@clerk/nextjs";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/app/logo";
import { API_URL, clerkDevelopment, clerkEnabled } from "@/lib/api";
import { APP_HOME } from "@/lib/app-url";

export const metadata = { title: "Sign in" };

export default function SignInPage() {
  if (!clerkEnabled) redirect(APP_HOME); // demo mode has no login
  return (
    <main className="matte fixed inset-0 z-50 flex flex-col items-center justify-center-safe gap-6 overflow-y-auto px-4 py-12 text-foreground">
      <Link
        href="/"
        className="flex items-center gap-2 rounded-md text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Logo className="size-6 text-foreground" />
        <span className="text-lg font-semibold tracking-tight">Ac0rn</span>
      </Link>
      <p className="max-w-sm text-center text-sm text-muted-foreground">
        {clerkDevelopment && "This preview uses Clerk’s development sign-in. "}
        {API_URL
          ? "Ac0rn saves buildings and bills to your account so you can access them from another device."
          : "Account storage is currently unavailable."}
      </p>
      <Suspense>
        <SignIn />
      </Suspense>
      <p className="glass max-w-sm rounded-xl px-4 py-3 text-center text-xs text-muted-foreground">
        By signing in or creating an account you agree to our{" "}
        <Link href="/terms" className="text-foreground underline underline-offset-2 hover:text-white/80">
          Terms of Service
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="text-foreground underline underline-offset-2 hover:text-white/80">
          Privacy Policy
        </Link>
        .
      </p>
    </main>
  );
}
