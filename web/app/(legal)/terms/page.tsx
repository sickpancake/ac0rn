import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Mail, Section } from "@/components/app/legal";

export const metadata: Metadata = { title: "Terms of Service" };

export default function Terms() {
  return (
    <LegalPage
      kicker="Terms of Service"
      title="The deal, in plain words"
      intro={
        <>
          <p>
            ac0rn is a free tool, built for a hackathon, that helps Oakville businesses estimate and cut their carbon
            emissions. By creating an account or entering data, you agree to these terms.
          </p>
          <p className="text-base">
            ac0rn is a student hackathon project, not a company. These terms are not legal advice.
          </p>
        </>
      }
    >
      <Section id="service" title="What ac0rn is">
        <ul>
          <li>It is free. We do not charge you or ask for payment details.</li>
          <li>
            It is a prototype. It may change, break, lose data, or shut down when the hackathon ends. Keep your own copy of
            any bills you enter.
          </li>
          <li>Businesses marked &ldquo;(demo)&rdquo; are made-up examples, not real companies.</li>
        </ul>
      </Section>

      <Section id="estimates" title="Estimates, not advice">
        <p>
          Our numbers are estimates made with public emission factors and simple maths, explained on our{" "}
          <Link href="/methodology">methodology page</Link>. They are not professional, financial, engineering or legal
          advice.
        </p>
        <p>
          Do not use them on their own for a regulatory filing, such as Ontario&rsquo;s Energy and Water Reporting and
          Benchmarking (EWRB). Check them with a qualified professional before you spend money on an action.
        </p>
      </Section>

      <Section id="account" title="Your account">
        <ul>
          <li>Sign-in is handled by Clerk. Keep your login safe; you are responsible for what happens in your account.</li>
          <li>Only enter data about a business you own, work for, or have permission to use.</li>
        </ul>
      </Section>

      <Section id="content" title="Your data">
        <p>
          The data you enter stays yours. You let us store and process it only to run ac0rn for you: to calculate,
          show and compare your emissions. Our <Link href="/privacy">Privacy Policy</Link> says what we collect and where it
          is stored.
        </p>
      </Section>

      <Section id="use" title="Fair use">
        <p>Please don&rsquo;t:</p>
        <ul>
          <li>break the law or upload someone else&rsquo;s personal information without permission;</li>
          <li>try to reach other people&rsquo;s data, or test, attack or overload our servers;</li>
          <li>upload malware, or scrape the service in a way that slows it down for others.</li>
        </ul>
        <p>We may suspend accounts that do.</p>
      </Section>

      <Section id="code" title="Open source">
        <p>
          ac0rn&rsquo;s code is open source under the MIT licence on{" "}
          <a href="https://github.com/sickpancake/ac0rn">GitHub</a>. That licence covers the code. These terms cover using
          the hosted website. Map data, emission factors and benchmarks come from public sources under their own licences,
          listed in the site footer.
        </p>
      </Section>

      <Section id="liability" title="No warranty">
        <p>
          ac0rn is provided &ldquo;as is&rdquo;, without warranties of any kind. As far as the law allows, the hackathon team
          is not liable for losses from using it, from decisions based on its estimates, or from lost data.
        </p>
      </Section>

      <Section id="ending" title="Ending">
        <p>
          You can stop using ac0rn at any time and ask us to delete your data (see the{" "}
          <Link href="/privacy#delete">Privacy Policy</Link>). We may shut the service down, for example after the
          hackathon.
        </p>
      </Section>

      <Section id="changes" title="Changes and law">
        <p>
          If we change these terms, we update the date at the top. If you keep using ac0rn after a change, the new terms
          apply. These terms are governed by the laws of Ontario and the federal laws of Canada that apply there.
        </p>
      </Section>

      <Section id="contact" title="Contact">
        <p>
          Questions or support: <Mail />.
        </p>
      </Section>
    </LegalPage>
  );
}
