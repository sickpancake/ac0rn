import { CONTACT, UPDATED } from "../legal";

export const metadata = { title: "Terms of service" };

export default function Terms() {
  return (
    <article>
      <h1>Terms of service</h1>
      <p className="text-white/45">Last updated {UPDATED}</p>

      <p>
        These terms cover your use of Ac0rn, a free tool that estimates the carbon emissions of businesses in Oakville,
        Ontario. Ac0rn is run by the small team that built it, not by a company. By creating an account or entering data,
        you agree to these terms and to our <a href="/privacy">privacy policy</a>.
      </p>

      <h2>What Ac0rn gives you</h2>
      <p>
        Ac0rn turns the bills and spending you enter into estimated greenhouse gas emissions, using published Government of
        Canada emission factors, and ranks actions that may cut them. It is free. We may change, pause or stop the service
        at any time, including when the project ends.
      </p>

      <h2>The numbers are estimates</h2>
      <p>
        Results depend on the data you enter and on average factors, so they are estimates, not measurements. Ac0rn is not
        professional, legal, financial or engineering advice, and it is not an audit or a verified emissions report.
      </p>
      <ul>
        <li>
          <strong>Reporting duties stay with you.</strong> If your building must report under Ontario Regulation 506/18
          (Energy and Water Reporting and Benchmarking) or any other rule, check every figure before you file. The
          checklist in Ac0rn is a guide, not a submission.
        </li>
        <li>Savings and payback figures are rough. Get quotes before you spend money on an upgrade.</li>
        <li>Building footprints and heights come from Town of Oakville open data and may be out of date.</li>
      </ul>

      <h2>Your account</h2>
      <p>
        You sign in through Clerk, our login provider. Keep your login to yourself and tell us if you think someone else
        has used it. You must be old enough to agree to these terms where you live, and you must have the right to enter
        the data you enter, for example because it is your business or you work for it.
      </p>

      <h2>Your data</h2>
      <p>
        You own the business details and bills you enter. You let us store and process them only to run Ac0rn for you:
        calculating your footprint, showing your dashboard, and comparing you with published benchmarks. We do not sell
        your data, show it to other users, or put it on the public map. The <a href="/privacy">privacy policy</a> says
        exactly what we keep and how to get it deleted.
      </p>

      <h2>Fair use</h2>
      <p>Please don&apos;t:</p>
      <ul>
        <li>enter data you have no right to use, or someone else&apos;s personal information;</li>
        <li>try to reach other people&apos;s data, break our security, or overload the service;</li>
        <li>scrape the service in bulk or use it for anything unlawful.</li>
      </ul>
      <p>We may suspend accounts that do.</p>

      <h2>Open source</h2>
      <p>
        Ac0rn&apos;s code is open source under the MIT licence at{" "}
        <a href="https://github.com/sickpancake/ac0rn">github.com/sickpancake/ac0rn</a>. The licence covers the code; these
        terms cover the hosted service. The data sets we use keep their own licences, listed on the methodology page.
      </p>

      <h2>No warranty, limited liability</h2>
      <p>
        Ac0rn is provided &quot;as is&quot; and &quot;as available&quot;, without warranties of any kind, including accuracy,
        fitness for a purpose, or uninterrupted service. As far as the law allows, we are not liable for indirect or
        consequential losses, lost profits, penalties, or decisions you make based on Ac0rn&apos;s estimates. Because the
        service is free, our total liability to you is limited to CAD $0, except where the law does not allow that limit.
        Nothing here removes rights you have under consumer protection law.
      </p>

      <h2>Ending your use</h2>
      <p>
        You can stop using Ac0rn at any time and ask us to delete your data, as the privacy policy explains. We may close
        accounts that break these terms or when we shut the service down.
      </p>

      <h2>Changes</h2>
      <p>
        If we change these terms, we&apos;ll update the date above. For big changes we&apos;ll also say so in the app.
        Using Ac0rn after a change means you accept the new terms.
      </p>

      <h2>Law</h2>
      <p>These terms are governed by the laws of Ontario and the federal laws of Canada that apply there.</p>

      <h2>Contact</h2>
      <p>{CONTACT}</p>
    </article>
  );
}
