import { CONTACT, UPDATED } from "../legal";

export const metadata = { title: "Privacy policy" };

export default function Privacy() {
  return (
    <article>
      <h1>Privacy policy</h1>
      <p className="text-white/45">Last updated {UPDATED}</p>

      <p>
        This policy explains what Ac0rn collects, why, where it is stored and what you can ask us to do with it. We
        follow Canada&apos;s Personal Information Protection and Electronic Documents Act (PIPEDA). The short version: we
        keep only what we need to calculate your footprint, we don&apos;t sell it, and we don&apos;t track you for ads.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>Your account.</strong> Your name, email address and login details, held by Clerk, our login provider.
          If you sign in with Google, Google shares your name, email and profile picture with Clerk. We store only your
          Clerk user ID next to your data.
        </li>
        <li>
          <strong>Your business.</strong> Its name, type, the building you picked on the map, its floor area and map
          location.
        </li>
        <li>
          <strong>Your bills and spending.</strong> The billing periods, amounts, units, categories and notes you type in
          or upload as a CSV file, and the emissions we calculate from them.
        </li>
        <li>
          <strong>Technical logs.</strong> Our hosting providers record basic request data, such as IP address, browser
          type and time, to run and secure the service.
        </li>
      </ul>
      <p>
        We don&apos;t collect payment details, and we don&apos;t use advertising or analytics trackers. Please don&apos;t put
        other people&apos;s personal information in notes or uploads.
      </p>

      <h2>How we use it</h2>
      <ul>
        <li>to sign you in and keep your businesses private to your account;</li>
        <li>to calculate your emissions, compare them with published benchmarks and rank actions;</li>
        <li>to keep the service working and secure, and to fix problems.</li>
      </ul>
      <p>
        The calculations are rules and arithmetic. We don&apos;t send your data to AI services or use it to train models.
      </p>

      <h2>Who can see it</h2>
      <p>
        Only you, through your account, and the people who run Ac0rn when they need to fix a problem or answer a request.
        Your business and bills are not shown on the public map or to other users. The map shows only the Town of
        Oakville&apos;s open building data. We share data with the service providers below, only to run Ac0rn, or when the
        law requires it.
      </p>

      <h2>Where it is stored</h2>
      <p>Ac0rn runs on these providers. Your data may be stored and processed outside Canada, mostly in the United States, where it may be subject to local law:</p>
      <ul>
        <li>Clerk: accounts and sign-in (United States).</li>
        <li>Supabase: the database holding your businesses and bills (United States, Oregon).</li>
        <li>Vercel and Railway: hosting for the website and the calculation server (United States).</li>
      </ul>

      <h2>Cookies and browser storage</h2>
      <p>
        We use only the cookies needed to keep you signed in, set by Clerk. In demo mode, when no account is involved,
        sample data is kept in your browser&apos;s local storage and never leaves your device. You can clear it at any
        time in your browser settings.
      </p>

      <h2>How long we keep it</h2>
      <p>
        We keep your data while your account is open. When you ask us to delete it, we remove your account, businesses
        and bills, normally within 30 days. Copies in provider backups expire on the provider&apos;s schedule. We may also
        delete everything when the project ends.
      </p>

      <h2>Your rights</h2>
      <p>
        You can ask to see the personal information we hold about you, correct it, or delete it, and you can withdraw your
        consent by closing your account. If you are not happy with our answer, you can complain to the{" "}
        <a href="https://www.priv.gc.ca/">Office of the Privacy Commissioner of Canada</a>.
      </p>

      <h2>Security</h2>
      <p>
        Data travels over HTTPS. The database blocks direct access from browsers; only our calculation server can read your
        businesses and bills, and only for the signed-in owner. No system is perfectly secure. If a breach puts you at
        real risk, we will tell you and the Privacy Commissioner as PIPEDA requires.
      </p>

      <h2>Children</h2>
      <p>Ac0rn is for businesses. It is not meant for children, and we don&apos;t knowingly collect their information.</p>

      <h2>Changes</h2>
      <p>If we change this policy, we&apos;ll update the date above, and for big changes we&apos;ll also say so in the app.</p>

      <h2>Contact</h2>
      <p>{CONTACT}</p>
    </article>
  );
}
