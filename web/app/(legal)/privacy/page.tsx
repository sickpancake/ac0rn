import type { Metadata } from "next";
import Link from "next/link";
import { Callout, InfoTable, LegalPage, Mail, Section } from "@/components/app/legal";

export const metadata: Metadata = { title: "Privacy Policy" };

const C = ({ children }: { children: string }) => (
  <code className="rounded bg-white/8 px-1.5 py-0.5 font-mono text-xs text-white break-all">{children}</code>
);

const SECTIONS = [
  { id: "collect", title: "What we collect" },
  { id: "storage", title: "Where it is stored" },
  { id: "cookies", title: "Cookies & browser storage" },
  { id: "access", title: "Who can see your data" },
  { id: "delete", title: "Deleting your data" },
  { id: "changes", title: "Changes" },
  { id: "contact", title: "Contact" },
];

export default function Privacy() {
  return (
    <LegalPage
      kicker="Privacy Policy"
      title="What we keep, where, and why"
      intro={
        <>
          <p>
            Businesses trust Ac0rn with their utility bills and purchases. This page explains plainly what we collect,
            where it is stored, and what your browser keeps.
          </p>
          <p className="text-sm text-white/55">
            Ac0rn is a student hackathon project, not a company. This page is not legal advice, and we hold no privacy
            or security certifications.
          </p>
        </>
      }
      summary={[
        "We only collect what is needed to sign you in and calculate your emissions.",
        "No payment details, no ads, no analytics or tracking cookies, and we never sell your data.",
        "Your data is stored in the United States (Supabase, Clerk, and Vercel).",
        "Email us anytime to have your account and data deleted.",
      ]}
      sections={SECTIONS}
    >
      <Section id="collect" number="01" title="What we collect">
        <InfoTable
          head={["Category", "Details", "Why", "Source"]}
          rows={[
            [
              "Account",
              "Name, email address, and profile photo (if signing in with Google or GitHub)",
              "Sign you in",
              "Clerk",
            ],
            [
              "Business profile",
              "Business name, type, building ID, floor area, and map coordinates",
              "Calculate and compare emissions",
              "You, during onboarding",
            ],
            [
              "Bills & activities",
              "Electricity (kWh), natural gas (m³), fuel (L), refrigerants (kg), waste (kg), travel and commuting (km), purchases (CAD), dates, and notes",
              "Calculate Scope 1, 2, and 3 emissions",
              "You, via form or CSV upload",
            ],
            [
              "Server logs",
              "IP address and browser information",
              "Run and secure the service",
              "Hosting providers (automatic)",
            ],
          ]}
        />
        <p>We do not collect payment details, sell data, show ads, or use analytics or tracking tools.</p>
      </Section>

      <Section id="storage" number="02" title="Where it is stored">
        <Callout>
          <strong>Stored outside Canada:</strong> Your data is stored in the United States. While there, it may be
          accessible to US courts, law enforcement, and national security authorities under US law. Canadian privacy law
          (PIPEDA) requires us to let you know.
        </Callout>
        <InfoTable
          head={["Service", "What it holds", "Location"]}
          rows={[
            [
              <a key="s" href="https://supabase.com/privacy">Supabase</a>,
              "Postgres database storing your businesses and activities",
              "AWS us-west-2 (Oregon, USA)",
            ],
            [
              <a key="c" href="https://clerk.com/legal/privacy">Clerk</a>,
              "Login account: email, name, and sign-in sessions",
              "United States (see Clerk's policy for current regions)",
            ],
            [
              <a key="v" href="https://vercel.com/legal/privacy-policy">Vercel</a>,
              "Runs the website and Python API, with short-lived server logs",
              "US West",
            ],
            [
              <a key="o" href="https://openfreemap.org/privacy/">OpenFreeMap</a>,
              "Map background tiles requested by your browser (sees your IP address; receives no account data)",
              "See OpenFreeMap's privacy page",
            ],
          ]}
        />
      </Section>

      <Section id="cookies" number="03" title="Cookies & browser storage">
        <p>
          We only use cookies and storage needed to keep you signed in. Clerk appends a short random suffix to some
          cookie names (for example, <C>__session_XNDznk2j</C>). This list reflects the cookies actually set on
          December 5, 2026.
        </p>
        <InfoTable
          head={["Name", "Set by", "Purpose", "Duration"]}
          rows={[
            [
              <C key="1">__session</C>,
              "Clerk",
              "Short-lived sign-in token that authenticates API requests",
              "Token renews ~1 min; cookie up to 1 year",
            ],
            [
              <C key="2">__client_uat</C>,
              "Clerk",
              "Tracks when you last signed in or out so open tabs stay in sync",
              "10 years, or until sign-out",
            ],
            [
              <C key="3">__refresh</C>,
              "Clerk",
              "Renews your session token (HttpOnly — hidden from page scripts)",
              "1 year, or until sign-out",
            ],
            [
              <C key="4">__clerk_db_jwt</C>,
              "Clerk",
              "Development and test sites only: links browser to Clerk's test instance",
              "1 year",
            ],
            [
              <C key="5">ac0rn-mock-v1</C>,
              "Ac0rn (localStorage)",
              "Keeps demo and older browser-saved buildings and bills on this device. If you use dashboard recovery, the selected building and its activity records are copied to your account.",
              "Until you clear browser data",
            ],
          ]}
        />
        <p>
          Every item above is strictly necessary. Because we use no advertising, analytics, or tracking cookies, the
          cookie notice is purely informational — there is nothing to accept or decline.
        </p>
      </Section>

      <Section id="access" number="04" title="Who can see your data">
        <ul>
          <li>
            <strong>Only your account.</strong> Only you, signed in, can view your businesses and activities.
          </li>
          <li>
            <strong>Blocked from public keys.</strong> Our database blocks the public website key from reading business
            data (verified to return &ldquo;permission denied&rdquo;).
          </li>
          <li>
            <strong>Public reference data.</strong> Emission factors and Ontario open-data peer benchmarks contain no
            personal information.
          </li>
          <li>
            <strong>Demo records.</strong> Businesses marked &ldquo;(demo)&rdquo; are fictional examples, not real
            companies.
          </li>
          <li>
            <strong>Hackathon team.</strong> The project team can access the database to operate and fix the service. We
            do not share your data with anyone else.
          </li>
        </ul>
      </Section>

      <Section id="delete" number="05" title="Deleting your data">
        <p>
          Email <Mail /> from the address you signed in with to request deletion of your account and data. Deletion is
          handled manually for the hackathon, so please allow a few days.
        </p>
        <p>We retain your data until you ask us to delete it or until the hackathon project is shut down.</p>
      </Section>

      <Section id="changes" number="06" title="Changes">
        <p>When we update this policy, we change the &ldquo;Last updated&rdquo; date at the top of the page.</p>
      </Section>

      <Section id="contact" number="07" title="Contact">
        <p>
          Questions, access requests, or deletion requests: <Mail />. See also our{" "}
          <Link href="/terms">Terms of Service</Link>.
        </p>
      </Section>
    </LegalPage>
  );
}
