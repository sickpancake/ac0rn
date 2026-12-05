import type { Metadata } from "next";
import Link from "next/link";
import { InfoTable, LegalPage, Mail, Section } from "@/components/app/legal";

export const metadata: Metadata = { title: "Privacy & cookies" };

const C = ({ children }: { children: string }) => <code className="font-mono text-xs break-all">{children}</code>;

export default function Privacy() {
  return (
    <LegalPage
      kicker="Privacy & cookies"
      title="What we keep, where, and why"
      intro={
        <>
          <p>
            Businesses trust ac0rn with their utility bills and purchases. This page says plainly what we collect, where it
            is stored, and what your browser keeps.
          </p>
          <p className="text-base">
            ac0rn is a student hackathon project, not a company. This page is not legal advice, and we hold no privacy or
            security certifications.
          </p>
        </>
      }
    >
      <Section id="collect" title="What we collect">
        <InfoTable
          head={["Data", "Why", "Where it comes from"]}
          rows={[
            ["Name, email address, and profile picture (if you sign in with Google or GitHub)", "To log you in", "Clerk, our login provider"],
            ["Business name, business type, building ID, floor area, map location (longitude and latitude)", "To calculate and compare your emissions", "You, during onboarding"],
            [
              "Bills and activities: electricity kWh, natural gas m³, fuel litres, refrigerant kg, waste kg, travel and commuting km, purchase amounts in CAD, dates, and your notes",
              "To calculate your Scope 1, 2 and 3 emissions",
              "You, by form or CSV upload",
            ],
            ["IP address and browser information in server logs", "To run and secure the service", "Collected automatically by our hosting providers"],
          ]}
        />
        <p>We do not collect payment details, sell data, show ads, or use analytics or tracking tools.</p>
      </Section>

      <Section id="storage" title="Where it's stored">
        <p>
          <strong>Your data is stored outside Canada, in the United States.</strong> While it is there, it may be accessible
          to US courts, law enforcement and national security authorities under US law. Canadian privacy law (PIPEDA)
          expects us to tell you this.
        </p>
        <InfoTable
          head={["Service", "What it holds", "Location"]}
          rows={[
            [<a key="s" href="https://supabase.com/privacy">Supabase</a>, "Our Postgres database: your businesses and activities", "AWS us-west-2 (Oregon, USA)"],
            [<a key="c" href="https://clerk.com/legal/privacy">Clerk</a>, "Your login account: email, name, and sign-in sessions", "United States (see Clerk's policy for current regions)"],
            [<a key="r" href="https://railway.com/legal/privacy">Railway</a>, "Runs our website and Python API, and keeps short-lived server logs", "US West"],
            [
              <a key="o" href="https://openfreemap.org/privacy/">OpenFreeMap</a>,
              "Map background images. Your browser asks it for map tiles, so it sees your IP address. It gets no account data.",
              "See their privacy page",
            ],
          ]}
        />
      </Section>

      <Section id="cookies" title="Cookies and browser storage">
        <p>
          We only use what is needed to keep you signed in. Clerk adds a short random suffix to some names, for example{" "}
          <C>__session_XNDznk2j</C>. This list comes from the cookies our sign-in actually set on 5 December 2026.
        </p>
        <InfoTable
          head={["Name", "Set by", "Purpose", "How long it lasts"]}
          rows={[
            [<C key="1">__session</C>, "Clerk", "Short-lived sign-in token that proves who you are to our API", "Token expires after about a minute and is renewed; cookie kept up to 1 year"],
            [<C key="2">__client_uat</C>, "Clerk", "Records when you last signed in or out, so every tab agrees", "10 years, or until you sign out"],
            [<C key="3">__refresh</C>, "Clerk", "Renews your session token. Hidden from page scripts (HttpOnly).", "1 year, or until you sign out"],
            [<C key="4">__clerk_db_jwt</C>, "Clerk", "Development and test sites only: links this browser to Clerk's test environment", "1 year"],
            [<C key="5">ac0rn-mock-v1</C>, "ac0rn (localStorage, not a cookie)", "Only in offline demo mode: keeps example data in your own browser. Never sent to us.", "Until you clear your browser data"],
          ]}
        />
        <p>
          All of these are strictly necessary. We use no advertising, analytics or tracking cookies, so the cookie notice
          is only a reminder: there is nothing to accept or decline.
        </p>
      </Section>

      <Section id="access" title="Who can see your data">
        <ul>
          <li>Only you, signed in to your account, can see your businesses and activities.</li>
          <li>
            Our database blocks the public website key from reading business data. We tested this: it returns
            &ldquo;permission denied&rdquo;.
          </li>
          <li>
            Public reference tables (emission factors, and peer benchmarks from Ontario&rsquo;s open data) contain no
            personal data.
          </li>
          <li>Businesses marked &ldquo;(demo)&rdquo; are made-up examples, not real companies.</li>
          <li>The hackathon team can reach the database to run and fix the service. We do not share your data with anyone else.</li>
        </ul>
      </Section>

      <Section id="delete" title="Deleting your data">
        <p>
          Email <Mail /> from the address you signed in with and ask us to delete your account and data. For the
          hackathon, deletion is done by hand, so allow a few days.
        </p>
        <p>We keep your data until you ask us to delete it, or until the hackathon project is shut down.</p>
      </Section>

      <Section id="changes" title="Changes">
        <p>
          If we change this page, we update the &ldquo;Last updated&rdquo; date at the top.
        </p>
      </Section>

      <Section id="contact" title="Contact">
        <p>
          Questions, access or deletion requests: <Mail />. See also our <Link href="/terms">Terms of Service</Link>.
        </p>
      </Section>
    </LegalPage>
  );
}
