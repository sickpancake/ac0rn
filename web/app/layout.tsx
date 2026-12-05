import type { Metadata } from "next";
import { Fraunces, Geist, Geist_Mono, Host_Grotesk } from "next/font/google";
import { CookieNotice } from "@/components/app/cookie-notice";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], axes: ["opsz", "SOFT"] });
const hostGrotesk = Host_Grotesk({ variable: "--font-host-grotesk", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "ac0rn · Oakville business carbon", template: "%s · ac0rn" },
  description: "Track, map and cut business carbon emissions in Oakville.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} ${fraunces.variable} ${hostGrotesk.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {children}
        <CookieNotice />
      </body>
    </html>
  );
}
