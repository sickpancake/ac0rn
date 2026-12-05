import type { Metadata } from "next";
import { Geist_Mono, Host_Grotesk } from "next/font/google";
import { CookieNotice } from "@/components/app/cookie-notice";
import "./globals.css";

// Host Grotesk everywhere; Geist Mono only for the landing's small metadata labels.
const hostGrotesk = Host_Grotesk({ variable: "--font-host-grotesk", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Ac0rn", template: "%s · Ac0rn" },
  description: "Track, map and cut business carbon emissions in Oakville.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${hostGrotesk.variable} ${geistMono.variable} dark h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {children}
        <CookieNotice />
      </body>
    </html>
  );
}
