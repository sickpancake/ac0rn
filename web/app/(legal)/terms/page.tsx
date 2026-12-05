import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Mail, Section } from "@/components/app/legal";

export const metadata: Metadata = { title: "Terms of Service" };

const SECTIONS = [
  { id: "service", title: "What Ac0rn is" },
  { id: "estimates", title: "Estimates, not advice" },
  { id: "account", title: "Your account" },
  { id: "content", title: "Your data" },
  { id: "use", title: "Fair use" },
  { id: "code", title: "Open source" },
  { id: "liability", title: "No warranty" },
  { id: "ending", title: "Ending" },
  { id: "changes", title: "Changes & governing law" },
  { id: "contact", title: "Contact" },
];

export default function Terms() {
  return (
    <LegalPage
      kicker="Terms of Service"
      title="The deal, in plain English"
      intro={
        <>
          <p>
            Ac0rn is a free tool that helps Oakville businesses estimate and reduce their carbon emissions. By creating
            an account or entering data, you agree to these terms.
          </p>
          <p className="text-sm text-white/55">
            Ac0rn is a student hackathon project, not a company. Nothing on this page is legal advice.
          </p>
        </>
      }
      summary={[
        "Ac0rn is free, open source, and built as a student hackathon prototype.",
        "Numbers are estimates from public emission factors — not professional or regulatory advice.",
        "Your data stays yours; we only use it to calculate, show, and compare your emissions.",
        "The service is provided \"as is\" and may change or shut down at any time.",
      ]}
      sections={SECTIONS}
    >
      <Section id="service" number="01" title="What Ac0rn is">
        <ul>
          <li>
            <strong>Free to use.</strong> We do not charge you or ask for payment details.
          </li>
          <li>
            <strong>Prototype status.</strong> Ac0rn may change, break, lose data, or shut down after the hackathon.
            Keep your own copies of any bills or CSVs you enter.
          </li>
          <li>
            <strong>Demo examples.</strong> Businesses marked &ldquo;(demo)&rdquo; are fictional examples, not real
            companies.
          </li>
        </ul>
      </Section>

      <Section id="estimates" number="02" title="Estimates, not advice">
        <p>
          All figures are estimates built from public emission factors and straightforward formulas, documented on our{" "}
          <Link href="/methodology">methodology page</Link>. They are not professional, financial, engineering, or legal
          advice.
        </p>
        <p>
          Do not rely on Ac0rn alone for regulatory filings such as Ontario&rsquo;s Energy and Water Reporting and
          Benchmarking (EWRB). Verify numbers with a qualified professional before spending money on a project.
        </p>
      </Section>

      <Section id="account" number="03" title="Your account">
        <ul>
          <li>
            <strong>Sign-in security.</strong> Authentication is handled by Clerk. Keep your login safe — you are
            responsible for activity in your account.
          </li>
          <li>
            <strong>Authorized business data.</strong> Only enter data for a business you own, work for, or have
            permission to represent.
          </li>
        </ul>
      </Section>

      <Section id="content" number="04" title="Your data">
        <p>
          The data you enter stays yours. You grant us permission to store and process it solely to run Ac0rn for you —
          calculating, displaying, and comparing your emissions.
        </p>
        <p>
          See our <Link href="/privacy">Privacy Policy</Link> for what we collect, where it is stored, and how to delete
          it.
        </p>
      </Section>

      <Section id="use" number="05" title="Fair use">
        <p>Please do not:</p>
        <ul>
          <li>Break the law or upload someone else&rsquo;s personal information without permission.</li>
          <li>Attempt to access other people&rsquo;s data, or probe, attack, or overload our servers.</li>
          <li>Upload malware, or scrape the service in a way that degrades it for others.</li>
        </ul>
        <p>We may suspend or remove accounts that violate these rules.</p>
      </Section>

      <Section id="code" number="06" title="Open source">
        <p>
          Ac0rn&rsquo;s source code is licensed under the MIT licence on{" "}
          <a href="https://github.com/sickpancake/ac0rn">GitHub</a>. That licence covers the code; these terms cover
          using the hosted website.
        </p>
        <p>
          Map data, emission factors, and benchmarks come from public sources under their own licences, credited in the
          site footer.
        </p>
      </Section>

      <Section id="liability" number="07" title="No warranty">
        <p>
          Ac0rn is provided &ldquo;as is&rdquo; without warranties of any kind. To the fullest extent permitted by law,
          the hackathon team is not liable for losses arising from using the service, decisions made from its estimates,
          or lost data.
        </p>
      </Section>

      <Section id="ending" number="08" title="Ending">
        <p>
          You can stop using Ac0rn at any time and ask us to delete your data (see{" "}
          <Link href="/privacy#delete">Deleting your data</Link>). We may also suspend or shut down the service, for
          example after the hackathon.
        </p>
      </Section>

      <Section id="changes" number="09" title="Changes & governing law">
        <p>
          When we update these terms, we change the &ldquo;Last updated&rdquo; date at the top. Continuing to use Ac0rn
          after an update means you accept the new terms.
        </p>
        <p>
          These terms are governed by the laws of Ontario and the applicable federal laws of Canada.
        </p>
      </Section>

      <Section id="contact" number="10" title="Contact">
        <p>
          Questions or support: <Mail />.
        </p>
      </Section>
    </LegalPage>
  );
}
