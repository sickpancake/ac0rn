export function Logo({ className }: { className?: string }) {
  // An acorn: cap + nut, drawn as two shapes so it reads at 20px.
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="none">
      <path d="M12 3v2.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M4.5 10.2C4.5 7 7.8 5.2 12 5.2s7.5 1.8 7.5 5H4.5Z" fill="currentColor" />
      <path d="M6 10.2h12c0 5.6-2.8 10-6 10.6-3.2-.6-6-5-6-10.6Z" fill="var(--ember)" />
    </svg>
  );
}
