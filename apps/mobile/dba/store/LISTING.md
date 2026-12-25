# Darbha — store listing kit

Everything to paste into App Store Connect and Google Play Console, in the order the
consoles ask for it. Facts about data collection come from reading the code (app, API,
database); if the app changes what it collects, update the privacy answers here first.

## Shared facts

| Field | Value |
| --- | --- |
| App name | **Darbhas** on both stores. The App Store Connect record (Apple ID 6850237633) was created with this name. The name under the icon stays **Darbha** (`app.json` → `name`), which Apple accepts as long as the two are this close. |
| Bundle ID / package | `com.sailendra.darbha.app` |
| Version | 2.0.0 (build numbers are managed by EAS) |
| Price | Free · no ads · no in-app purchases |
| Category | App Store: **Books** · Google Play: **Books & Reference** |
| Marketing / website URL | https://darbha.info |
| Support URL | https://darbha.info/support |
| Privacy policy URL | https://darbha.info/privacy |
| Account deletion URL (Play) | https://darbha.info/delete-account |
| Contact email (public) | sailendra.darbha@gmail.com |
| Copyright (App Store) | 2026 Sailendra Darbha |

## Description (both stores)

Use as the App Store **Description** and the Play **Full description**.

```
The Darbha family's own bookshelf. One surname, many voices: poets, playwrights, storytellers and travellers from the family publish their work here, each with a page of their own.

READ
• A home feed of everything the family has published this week or this month
• Every writer's page in their own colours, with their life story and their works gathered as poems, plays, talks and travel writing
• Comfortable reading in English and Telugu, in light or dark mode

CLAP AND SHARE
• Clap for the pieces you love, no account needed
• Share any work with a link that opens on the web

FOR THE FAMILY'S WRITERS
• Apply for your own corner of the web, yourname.darbha.info, right from the app
• Writers sign in to the Studio to write and publish new pieces, add cover photos and edit their page
• Every writer is invited and welcomed by the family

No ads. No tracking. Reading needs no account.
```

## App Store Connect

| Field | Value |
| --- | --- |
| Subtitle (30) | `Poems, plays & travel essays` |
| Promotional text (170) | `New from the family: read the latest poems, plays and talks in English and Telugu, clap for the ones you love, and share them with anyone.` |
| Keywords (100) | `poetry,telugu,family,writers,literature,reading,talks,memoir,stories,verse,blog,legacy,heritage` |
| Primary language | English (U.K.) or English (U.S.) |
| Screenshots | `store/app-store/01`–`06` — 6.9″ iPhone, 1320×2868, JPEG, no alpha: Home, Writers, a writer's page, a Telugu talk, an English poem, Home in dark mode. Upload in that order. iPhone only (no iPad build). |

**Pricing and Availability:** Free. Countries are your call: the first app launched in India
only, which avoided the EU trader declaration (legal name and address on the public listing).
For Darbha, pick India plus wherever the family reads from, and leave the EU storefronts off
unless someone there needs it. Countries can be added later without a new build.

**Export compliance:** nothing to answer; the build declares standard encryption only
(`ITSAppUsesNonExemptEncryption = NO`, from `app.json`).

**Content rights:** "Does your app contain, show, or access third-party content?" → **Yes**,
and you have the rights: it shows works the family's writers publish themselves.

### App Privacy ("nutrition label")

Tracking: **No** — nothing is used to track people across apps or websites.

Data **linked to the user** — purpose **App Functionality** only:

| Category | Type | Where it comes from |
| --- | --- | --- |
| Contact Info | Name | Apply form; becomes the writer's display name |
| Contact Info | Email Address | Apply form; writer sign-in |
| Contact Info | Phone Number | Apply form (for the welcome call) |
| User Content | Photos or Videos | Cover photos and site photo a writer uploads |
| User Content | Other User Content | Works, bio and "Life" details a writer publishes; the apply-form message |
| Identifiers | User ID | The writer's sign-in account id |

Data **not linked to the user** — purpose **App Functionality** only:

| Category | Type | Where it comes from |
| --- | --- | --- |
| Identifiers | Device ID | The random reader ID created on the first clap (not an advertising or hardware ID) |
| Usage Data | Product Interaction | Clap counts per work |

Not collected: location, financial info, health, contacts, browsing or search history,
diagnostics, purchases, sensitive info.

### Age rating

Answer by the actual writing on the site. With no violence, sexual content, profanity,
drugs, gambling or horror, answer **None** throughout. Capabilities:

- Unrestricted web access: **No** (links open in the system browser)
- User-generated content: **Yes** — invited writers publish; readers can't post or message
- Messaging / chat: **No** · Advertising: **No** · Parental controls / age assurance: **No**

### App Review information

- **Sign-in required:** yes — fill in the demo account (see "Demo account" below).
- **Contact:** your name, phone, sailendra.darbha@gmail.com.
- **Notes:**

```
Darbhas (shown as "Darbha" on the Home Screen and inside the app) is a reading app for writing that members of the Darbha family publish on darbha.info. Reading needs no account.

Writers can't sign up freely: anyone can apply from the app (Writers tab → "Apply for a subdomain"), the family admin reviews each application and phones the applicant, and approved writers receive an email invitation to set their password. Readers can only read, clap and share; they have no accounts and can't post, comment or message.

To review the Studio, open the Studio tab and sign in with the demo account below. It already holds a few sample works and belongs to a hidden demo site that doesn't appear in the app or on the website, so please feel free to create, edit and publish works.

User-generated content and moderation (Guideline 1.2)
- Filter: nothing is posted by anyone we haven't approved. Each writer is reviewed, phoned and invited individually; there is no open sign-up.
- Report: every work ends with "Report a concern", which opens an email to us with the work's title and link filled in. We act on reports within 24 hours.
- Block: any reader can hide a writer, from the foot of that writer's page or of any of their works ("Hide this writer"). Their writing then stops appearing in the feed and the Writers list on that device, and Settings → Hidden writers shows them again. Readers have no accounts and can't contact each other or a writer.
- Remove: the family admin can hide a writer's site at once (Studio → Sites → Visible/Hidden), which removes all of that writer's work from the app and the website, can delete any single work (Studio → Works), and can delete the account.
- Contact: sailendra.darbha@gmail.com, published at darbha.info/support and in the app under Settings → Help & support.
A screen recording of the report, hide and takedown flow is attached.

Account deletion (5.1.1(v)): signed in, open Settings → Delete my account → Request deletion. The family admin completes deletions within 7 days (the request can be cancelled until then); admins see pending requests in Studio → Deletion requests.
```

**Attach to the first submission** (the first app's review came back asking for exactly this):
a screen recording from the TestFlight build on your iPhone, about a minute, showing
1. a work page → **Report a concern** → the Mail draft with the title and link filled in;
2. the same page → **Hide this writer** → Hide → the feed and the Writers tab without them →
   **Settings → Hidden writers → Show again** → they're back;
3. signed in as admin: **Studio → Sites** → set the demo site to **Visible** and show it in
   the Writers tab, then set it to **Hidden** and show the Writers tab without it. Leave it
   Hidden: the notes above tell the reviewer the demo site is hidden;
4. **Studio → Works** → **Delete** on a demo work → it's gone.

The "within 24 hours" line is a promise you are making to Apple; change the number if you
want a different one, but Apple expects a stated turnaround.

### Order of operations (from "Publishing an app to the App Store: the steps we followed")

1. **You, once:** `eas build --platform ios --profile production`, interactively. Sign in
   with your Apple ID and the two-factor code, and when asked about the distribution
   certificate choose **reuse the existing one** (the account is at Apple's limit of three).
   This also registers the bundle identifier `com.sailendra.darbha.app`.
2. **You, while it queues:** App Store Connect → Apps → **+** → New App: iOS, name `Darbhas`,
   the bundle identifier from the dropdown, any SKU (e.g. `darbha-ios`). Copy the ten-digit
   **Apple ID** from App Information into `eas.json` as `submit.production.ios.ascAppId`.
3. **You:** `eas submit --platform ios --profile production --latest`. If the terminal
   freezes at "Submitting", check the Submissions page on expo.dev before running it again.
   Read Apple's email after processing (5–10 minutes).
4. **You, on your iPhone:** TestFlight → internal group → install. Create the demo account
   first (see "Demo account" below): the Studio checks and the video need it. Check:
   - the feed loads, so the build talks to api.darbha.info;
   - the Studio tab shows the sign-in form. "Sign-in isn't set up in this build" means the
     build has no Supabase values: a `production` build reads EAS's production environment,
     so the two values have to be there, and then it takes a new build;
   - Studio sign-in with the demo account;
   - choosing a cover photo. The system photo picker opens with no permission prompt,
     because the app only ever opens the picker. If iOS does ask, the prompt reads "Darbha
     uses your photos for cover images and your site photo.";
   - Report a concern opens a mail draft (the phone's mail app needs an account signed in);
   - Hide this writer and Show again both work;
   - Open on the web opens Safari;
   - Settings → Delete my account → Request deletion, then Cancel deletion request.

   Record the video above here.
5. **You:** fill in this file's fields in App Store Connect. Every field must be filled
   before Submit is enabled.
6. **You:** version page → Add Build → choose manual or automatic release → Add for Review →
   Submit for Review. Reply in the review thread if Apple writes back.

## Google Play Console

| Field | Value |
| --- | --- |
| App name (30) | `Darbhas` (same as the App Store) |
| Short description (80) | `Poems, plays & travel essays from the Darbha family, in English and Telugu.` |
| App icon | `store/play/icon-512.png` (512×512) |
| Feature graphic | `store/play/feature-graphic-1024x500.png` (1024×500, no alpha) |
| Phone screenshots | `store/play/` (to capture from your Android phone) |
| Category / tags | Books & Reference; add tags about books, poetry or literature if offered |
| Contact email | sailendra.darbha@gmail.com · Website: https://darbha.info |

### App content (Policy → App content)

- **Privacy policy:** https://darbha.info/privacy
- **App access:** "All or some functionality is restricted" → add the demo account with the
  instructions "Open the Studio tab and sign in. The account belongs to a hidden demo site."
- **Ads:** No
- **Content rating** (IARC questionnaire): category **Reference, News, or Educational**;
  violence/sexuality/language/controlled substances/gambling: **No** (unless the writing
  says otherwise); users can interact or exchange content: **Yes** — invited writers
  publish works everyone can read; readers can't message; no location sharing; no
  digital purchases. If asked whether users can report content and block other users:
  **Yes** to both ("Report a concern" on every work; "Hide this writer").
- **Target audience:** 13–15, 16–17 and 18+ (not under 13, which keeps it out of the
  Families programme). "Appeals to children?" → No.
- **News app:** No · **Government app:** No · **Financial features:** none · **Health:** none
- **Data safety:**
  - Collects data: **Yes** · Shares with third parties: **No** (Supabase, Google Cloud and
    Vercel only process data for us, which Google doesn't count as sharing)
  - Encrypted in transit: **Yes**
  - Accounts: **Yes, username and password** · Account deletion web link:
    https://darbha.info/delete-account · Users can request data deletion: **Yes**
  - Data types (all **collected, not shared, optional**, purpose **App functionality**;
    add **Account management** for email and user IDs):

    | Section | Type |
    | --- | --- |
    | Personal info | Name · Email address · Phone number · User IDs · Other info (bio and "Life" details) |
    | Photos and videos | Photos |
    | App activity | App interactions (claps) · Other user-generated content (works, apply message) |
    | Device or other IDs | Device or other IDs (the random reader ID for claps) |

### Testing track (personal account: 12 testers × 14 days)

1. **Testing → Closed testing → Create track** (or use "Alpha"). Testers: an email list of
   at least 12 Gmail / Google Workspace addresses — family is perfect.
2. **Create release**, upload the `.aab` from the EAS build page, release notes:
   `First family test of the Darbha app. Read, clap, and tell us what feels off.`
3. Roll out, then send every tester the **opt-in link** (shown on the track's Testers tab).
   Each tester opens it while signed in to the Google account you listed, taps
   "Become a tester", then installs from the Play Store link on that page.
4. Testers keep the app installed and open it now and then for 14 days in a row.
   Anyone with the old test APK must uninstall it first (Play re-signs the app).
5. Day 15+: **Dashboard → Apply for production**, answer the questions about the test.

## Demo account (for both stores' reviewers)

Create this yourself (passwords stay with you):

1. Approve an application for a slug like `review` using an email inbox you control, or
   invite that email to a new site from Studio → Sites.
2. Set the password from the invitation email.
3. In Studio → Sites (or the web admin → Sites), set the site to **Hidden** so it never
   appears in the app, the feed or on darbha.info.
4. Sign in as that account and publish two or three sample works and fill in the site
   profile. A reviewer who meets an empty Studio can't tell whether it works.
5. Put the email and password into App Store Connect (App Review information) and Play
   Console (App access). Don't commit them anywhere.
