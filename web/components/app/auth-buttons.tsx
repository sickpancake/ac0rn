"use client";
import { Show, SignInButton, UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";

export function AuthButtons() {
  return (
    <>
      <Show when="signed-out">
        {/* New accounts add their building first; returning users go to their dashboard. */}
        <SignInButton mode="modal" fallbackRedirectUrl="/dashboard" signUpFallbackRedirectUrl="/onboarding">
          <Button variant="outline" size="sm">Sign in</Button>
        </SignInButton>
      </Show>
      <Show when="signed-in">
        <Link href="/dashboard" className={buttonVariants({ variant: "ghost", size: "sm" })}>Dashboard</Link>
        <UserButton />
      </Show>
    </>
  );
}
