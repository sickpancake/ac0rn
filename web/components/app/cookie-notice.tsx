"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";

const KEY = "ac0rn-cookie-notice";
const noSubscribe = () => () => {};
const seenBefore = () => {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return false; // storage blocked: show it, it just won't be remembered
  }
};

// A one-time reminder, not a consent banner: every cookie we set is strictly necessary (see /privacy#cookies).
export function CookieNotice() {
  const seen = useSyncExternalStore(noSubscribe, seenBefore, () => true); // hidden in server HTML
  const [closed, setClosed] = useState(false);
  if (seen || closed) return null;

  function close() {
    try {
      localStorage.setItem(KEY, "1");
    } catch {}
    setClosed(true);
  }

  return (
    <section
      aria-label="Cookie notice"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-xl flex-col gap-3 rounded-2xl border border-white/15 bg-black/75 p-4 font-[family-name:var(--font-host-grotesk)] text-sm text-white/75 shadow-2xl backdrop-blur-xl sm:flex-row sm:items-center sm:gap-5 sm:pl-5"
    >
      <p className="flex-1 text-pretty">
        We only use the cookies needed to keep you signed in. No ads, no tracking.{" "}
        <Link
          href="/privacy#cookies"
          className="whitespace-nowrap text-white underline decoration-white/30 underline-offset-4 hover:decoration-white"
        >
          Privacy &amp; cookies
        </Link>
      </p>
      <button
        type="button"
        onClick={close}
        className="h-10 shrink-0 rounded-full bg-white px-5 font-medium text-black transition hover:bg-white/85 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
      >
        Got it
      </button>
    </section>
  );
}
