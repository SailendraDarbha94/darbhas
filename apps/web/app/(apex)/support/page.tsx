import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { CONTACT_EMAIL } from "@/lib/contact";
import { SITE_DOMAIN, apexUrl } from "@/lib/tenant-host";

export const metadata: Metadata = {
  title: "Help & support",
  description: `How to reach the family behind ${SITE_DOMAIN}, apply for a site, and sign in.`,
  alternates: { canonical: `${apexUrl()}/support` },
};

/** Public help page; the app's Settings links here as "Help & support". */
export default function SupportPage() {
  return (
    <LegalPage title="Help &amp; support" lastUpdated="November 2026">
      <p>
        {SITE_DOMAIN} is kept by the family. For a question, a problem, or anything about your
        data, write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>

      <h2>Applying for a site</h2>
      <p>
        Members of the Darbha family who write can apply for their own subdomain with the{" "}
        <a href="/apply">application form</a>, on the web or in the Darbha app. A member of the
        family calls the number you share to verify and welcome you, and once you&apos;re
        approved you get an email invitation to set up your writer login.
      </p>

      <h2>Signing in</h2>
      <p>
        Writers sign in with the email address and password they set up from that invitation:
        in the app&apos;s <strong>Studio</strong>{" "}tab, or on the web at{" "}
        <a href="/admin">{SITE_DOMAIN}/admin</a>. Readers don&apos;t need an account.
      </p>

      <h2>Forgotten your password?</h2>
      <p>
        Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>{" "}from the address you sign
        in with and we&apos;ll help you set a new one. While you&apos;re signed in, you can change
        it any time under <strong>Settings</strong>{" "}&rarr; <strong>Change password</strong>.
      </p>

      <h2>Your data</h2>
      <ul>
        <li>
          <a href="/privacy">Privacy policy</a> — what we collect, and why.
        </li>
        <li>
          <a href="/terms">Terms &amp; conditions</a> — the house rules.
        </li>
        <li>
          <a href="/delete-account">Delete your account</a> — how to do it, and what goes.
        </li>
      </ul>
    </LegalPage>
  );
}
