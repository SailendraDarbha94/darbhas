import type { Metadata } from "next";
import { DELETION_GRACE_DAYS } from "@darbha/types";
import { LegalPage } from "@/components/legal-page";
import { CONTACT_EMAIL } from "@/lib/contact";
import { SITE_DOMAIN, apexUrl } from "@/lib/tenant-host";

export const metadata: Metadata = {
  title: "Delete your account",
  description: `How to delete your ${SITE_DOMAIN} account, what gets deleted, and when.`,
  alternates: { canonical: `${apexUrl()}/delete-account` },
};

/**
 * Public account-deletion page (the stores ask for one reachable without the
 * app). Keep it in step with the request flow in the app and the dashboard.
 */
export default function DeleteAccountPage() {
  return (
    <LegalPage title="Delete your account" lastUpdated="November 2026">
      <p>
        If you have a writer account on {SITE_DOMAIN}, you can ask for it to be deleted at any
        time, whichever way suits you. The family admin completes every request within{" "}
        {DELETION_GRACE_DAYS} days, and until then you can change your mind.
      </p>

      <h2>From the app</h2>
      <p>
        Signed in to the Darbha app, open <strong>Settings</strong>{" "}&rarr;{" "}
        <strong>Delete my account</strong>{" "}&rarr; <strong>Request deletion</strong>.
      </p>

      <h2>On the web</h2>
      <p>
        Sign in at <a href="/admin">{SITE_DOMAIN}/admin</a>, then open{" "}
        <strong>Settings</strong>. Under <strong>Delete account</strong>, choose{" "}
        <strong>Delete my account</strong>{" "}and confirm.
      </p>

      <h2>By email</h2>
      <p>
        Write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>{" "}from the address you sign
        in with, so we know the request is really yours.
      </p>

      <h2>What gets deleted</h2>
      <ul>
        <li>
          <strong>Your login</strong> — your email address and password.
        </li>
        <li>
          <strong>Your site and every work on it</strong> — published or draft, along with your
          bio, your Life details and the claps readers gave. If another writer shares the site
          with you, it stays for them.
        </li>
        <li>
          <strong>Photos you uploaded</strong> — covers and your site photo, unless a site that
          stays still uses them.
        </li>
        <li>
          <strong>Your application</strong> — the name, email address, phone number and message
          you sent when you applied.
        </li>
      </ul>
      <p>
        It all happens within {DELETION_GRACE_DAYS} days of your request. Until then you can
        cancel from the same Settings screen, or by emailing us.
      </p>

      <h2>What stays</h2>
      <ul>
        <li>
          Claps you gave as a reader. They&apos;re anonymous and were never linked to you or your
          account.
        </li>
        <li>
          Our hosting providers&apos; technical logs, which expire on their own schedule.
        </li>
      </ul>

      <h2>Only applied, never got an account?</h2>
      <p>
        Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>{" "}from the address you
        applied with and we&apos;ll delete your application.
      </p>
    </LegalPage>
  );
}
