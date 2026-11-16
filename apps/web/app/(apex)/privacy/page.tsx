import type { Metadata } from "next";
import { DELETION_GRACE_DAYS } from "@darbha/types";
import { LegalPage } from "@/components/legal-page";
import { CONTACT_EMAIL } from "@/lib/contact";
import { apexUrl } from "@/lib/tenant-host";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How darbha.info handles the little data it collects.",
  alternates: { canonical: `${apexUrl()}/privacy` },
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" lastUpdated="November 2026">
      <p>
        darbha.info is a family-run website that publishes the writing of members of the Darbha
        family. We collect as little personal information as we can get away with, and this page
        explains all of it.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>Subdomain applications.</strong>{" "}When you apply for a subdomain we collect your
          name, requested subdomain, email address, phone number, what you write, and an optional
          message. We use this only to review the application: a member of the community calls
          the number you share to verify and welcome you, and if you&apos;re approved your email
          receives the invitation to set up your writer login.
        </li>
        <li>
          <strong>Writer accounts.</strong>{" "}Family members who manage a site sign in with an email
          address and password. Published works appear under the writer&apos;s name — that is the
          point of the site. So do the site details a writer chooses to publish: a bio, and
          &ldquo;Life&rdquo; details like birth date and place, parents, education and career.
          These are public, and writers can edit them any time.
        </li>
        <li>
          <strong>Claps.</strong>{" "}If you clap for a work, your browser or the Darbha app keeps a
          random ID (not linked to you or any account), and we store a one-way hash of your IP
          address — never the address itself. Both exist only to cap claps at 50 per reader.
        </li>
        <li>
          <strong>The Darbha app.</strong>{" "}On your device it keeps your display preferences, the
          random clap ID if you clap, and — if you&apos;re a writer who signs in — your sign-in
          session until you sign out. It asks for photo-library access only when a writer picks a
          cover or site photo, and uploads only the chosen photo, which then appears publicly on
          their site. No analytics, ads or tracking SDKs.
        </li>
        <li>
          <strong>Server logs.</strong>{" "}Our hosting providers keep standard technical logs
          (IP address, browser type, pages requested) to run and secure the service.
        </li>
      </ul>

      <h2>What we don&apos;t do</h2>
      <ul>
        <li>No advertising, no analytics trackers, no marketing emails.</li>
        <li>No selling or sharing of your information with anyone for their own use.</li>
        <li>
          No cookies. Writers who sign in on the web keep their session in the browser&apos;s local
          storage until they sign out.
        </li>
      </ul>

      <h2>Where your data lives</h2>
      <p>
        Content and accounts are stored with Supabase (our database and authentication provider).
        The website is served by Vercel and our API by Google Cloud Run. These providers process
        data on our behalf to run the site, and nothing more. Writers&apos; pages may load the
        typeface the writer picked from Google Fonts, which sees your IP address, like any font
        download.
      </p>

      <h2>Deleting your data</h2>
      <ul>
        <li>
          Writers can delete their account from Settings in the app or on the web dashboard. The
          family admin completes it within {DELETION_GRACE_DAYS} days, and you can cancel until
          then — see <a href="/delete-account">Delete your account</a>{" "}for what goes.
        </li>
        <li>
          Applied but never got an account? Email{" "}
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>{" "}and we&apos;ll delete your
          application.
        </li>
        <li>Writers can unpublish or delete individual works themselves, any time.</li>
      </ul>

      <h2>Changes</h2>
      <p>
        If this policy changes, we&apos;ll update this page and the date at the top. Meaningful
        changes will be flagged on the home page.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about your data, or about this policy? Write to{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </LegalPage>
  );
}
