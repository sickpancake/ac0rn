"use client";
import Link from "next/link";
import { SignUpButton, useAuth } from "@clerk/nextjs";
import { buttonVariants } from "@/components/ui/button";
import { clerkEnabled } from "@/lib/api";

type Props = { className?: string; children?: React.ReactNode };

/**
 * The funnel's front door: "Add your building". Signed-in visitors (and demo mode) go straight to onboarding.
 * Signed-out visitors get the sign-up modal first and land on onboarding afterwards, whether they create an
 * account or sign in to an existing one, instead of being bounced to a hosted sign-in page.
 */
export function StartButton({ className = buttonVariants({ size: "sm" }), children = "Add your building" }: Props) {
  const link = <Link href="/onboarding" className={className}>{children}</Link>;
  return clerkEnabled ? <WithSignUp link={link} className={className}>{children}</WithSignUp> : link;
}

function WithSignUp({ link, className, children }: Props & { link: React.ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();
  // Until Clerk has loaded, the plain link is right for everyone: /onboarding is protected, so it still asks for sign-in.
  if (!isLoaded || isSignedIn) return link;
  return (
    <SignUpButton mode="modal" forceRedirectUrl="/onboarding" signInForceRedirectUrl="/onboarding">
      <button type="button" className={className}>{children}</button>
    </SignUpButton>
  );
}
