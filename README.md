# darbha.info — a legacy of writers, travellers & narrators

A multi-tenant platform for the Darbha family. The apex site shows a gallery of every hosted
Darbha with an application form; each writer gets their own themed subdomain.

| Surface | Where | What |
| --- | --- | --- |
| `darbha.info` | Vercel (`apps/web`) | Gallery of Darbha cards + "apply for a subdomain" form |
| `{name}.darbha.info` | same Next.js app | Per-person site (wildcard routing via `proxy.ts`) |
| `admin.darbha.info` (or `/admin`) | same Next.js app | Writer/admin dashboard (Supabase auth) |
| `api.darbha.info` | Google Cloud Run (`apps/api`) | NestJS REST API on Supabase Postgres |
| Darbha (mobile) | Expo (`apps/mobile/dba`) | The family app: reader feed, writers' pages with claps, and the studio |

## Layout

```
apps/
  web/           Next.js 16 (App Router, Tailwind v4) — apex, subdomains, admin
  api/           NestJS 11 — tenants, works, applications + Supabase JWT auth
  mobile/
    dba/         Expo SDK 57 — the "Darbha" app; standalone npm project, NOT in the pnpm workspace
packages/
  types/         Shared TypeScript domain types
  ui/            Themeable React components (cards, hero, palettes)
  db/            Prisma 7 schema, migrations, Supabase setup SQL
  config/        Shared tsconfig presets
```

## Prerequisites

- Node >= 20.9, pnpm 10 (`corepack enable`)
- A Supabase project (free tier is fine)
- Accounts on Vercel (web + DNS) and Google Cloud (API on Cloud Run) for deploys

## First-time setup

```bash
pnpm install

# 1. Point Prisma at Supabase — use the SESSION-MODE POOLER (port 5432,
#    aws-<n>-<region>.pooler.supabase.com). The old db.<ref>.supabase.co
#    direct host is IPv6-only and won't resolve on most networks.
cp packages/db/.env.example packages/db/.env   # fill in DATABASE_URL

# 2. Create tables, then seed the three starter tenants
pnpm --filter @darbha/db migrate:deploy
pnpm db:seed

# 3. Run packages/db/supabase/setup.sql in the Supabase SQL editor
#    (RLS, the public `media` storage bucket, and the auth->profiles trigger).
#    Then add the storage upload policy via the dashboard - the SQL editor
#    can't create policies on storage.objects. See the note at the bottom
#    of setup.sql for the exact two clicks.

# 4. Configure the apps
cp apps/api/.env.example apps/api/.env         # pooled DATABASE_URL + SUPABASE_URL
cp apps/web/.env.example apps/web/.env.local   # API URL + Supabase anon key
```

Create your own login in Supabase (Authentication -> Add user), then promote yourself
(this works whether or not your profile row exists yet):

```sql
insert into public.profiles (id, role)
select id, 'admin' from auth.users where email = 'you@example.com'
on conflict (id) do update set role = 'admin';
```

To let a writer manage a site, link their profile: `update public.profiles set tenant_id = '<tenant-id>' where id = '<their-user-id>';`

## Develop

```bash
pnpm dev:site     # NestJS api (4400) + Next.js web (3400) only
pnpm dev          # everything
pnpm dev:mobile   # Expo app (own npm install first: cd apps/mobile/dba && npm install)
```

- Apex: http://localhost:3400
- Subdomains work locally out of the box: http://sailendra.localhost:3400
- Admin: http://localhost:3400/admin (or http://admin.localhost:3400)
- API: http://localhost:4400/v1 (health check at `/v1/health`)

## How multi-tenancy works

[apps/web/proxy.ts](apps/web/proxy.ts) inspects the `Host` header:

- apex / `www` -> the gallery + apply form
- `admin.` -> rewritten to `/admin`
- anything else -> rewritten to `/s/{subdomain}`, which fetches the tenant (name, theme,
  published works) from the API and renders the shared template with that tenant's palette

Adding a Darbha is a data change, not a deploy: approving an application in the admin
dashboard creates the tenant row and the subdomain is live immediately. Approval also
emails the applicant a Supabase invite — they set their own password at `/welcome` and
their login is auto-linked to the new site (requires `SUPABASE_SERVICE_ROLE_KEY` on the
API; without it the site is still created and the toast tells the admin to onboard
manually). Applications collect a phone number so a community member can call to verify
before approving.

Public pages cache API data for 60s, so edits appear on the live site within a minute
or so of saving.

## The admin — Darbha Studio

`admin.darbha.info` (Supabase email/password auth; roles come from `public.profiles`):

- **Works** — write/edit in Markdown, cover images, tags, language (English/Telugu),
  draft vs published, and an explicit date field (when the piece was *written*, not
  uploaded). Admins pick which writer a new work belongs to; writers are scoped to
  their own site automatically.
- **My Site** — each writer edits their own public identity: display name, tagline,
  bio, photo, theme preset, and the structured "Life" profile (roles, born, parents,
  education/career timelines). Blank sections simply don't render publicly. Admins get
  a site picker to curate any site (e.g. Baburao's memorial page).
- **Applications** (admin) — approve to create the tenant + live subdomain (and send the
  writer their invite email), or reject. Cards show the applicant's phone for the
  community outreach call.
- **Sites** (admin) — theme presets, gallery visibility, and **Invite writer**: emails a
  set-your-password invite for an existing site (how seeded sites like Phanindra's get
  their writer onboarded), with the same safeguards as approval invites.
- **Deletions** (admin) — account deletion requests from the app's or the dashboard's
  Settings, oldest first; complete each within 7 days (overdue ones show in red, and the
  Overview shows a notice while any are waiting). Completing removes the login, their
  photos, their site (unless another writer shares it), their application and profile.
  The last admin can't be deleted.
- **Settings** — change your password (current password required), and **Delete account**:
  request deletion (an admin completes it within 7 days) or cancel a pending request.
- My Site also offers a curated Google-font picker for a site's Latin text
  (whitelisted families only; Telugu always renders in Noto Serif Telugu).
- Every action confirms or fails via glass toasts (top right).

## Claps

Readers can applaud a work Medium-style, up to 50 claps each, with no login. A reader
is a random ID their browser keeps in local storage; the per-reader cap is enforced in
one atomic SQL statement. A looser per-IP backstop (250 per work) stops anyone from
clearing storage to clap again, without locking out households or mobile carriers that
share an address. IPs are stored only as an HMAC keyed by `IP_HASH_SALT` (falls back to
`DATABASE_URL`, so no new secret is required). The `claps` table has RLS on with no
policies, so only the API can reach it.

## SEO & discovery

Each host serves its own `robots.txt` and `sitemap.xml` (the apex also lists every
writer's homepage; `admin.` disallows crawling). Pages carry canonical URLs, OpenGraph
tags, and JSON-LD (`Person` on tenant pages, `CreativeWork` with `inLanguage` on works).
Google Search Console is verified as a **Domain property** (DNS TXT in Vercel), which
covers the apex and every `*.darbha.info` subdomain with one verification.

## Deploy

### 1. Supabase

Create the project, run the migration + `setup.sql` as above.

### 2. API -> Google Cloud Run

The API runs as a container on Cloud Run in `asia-southeast1` (Singapore — nearest
region to the Supabase Mumbai database that supports domain mappings; Mumbai itself
doesn't). Built remotely with Cloud Build from [apps/api/Dockerfile](apps/api/Dockerfile)
via [cloudbuild.yaml](cloudbuild.yaml):

```bash
gcloud builds submit --config cloudbuild.yaml --substitutions=_TAG=$(git rev-parse --short HEAD) .
gcloud run deploy darbha-api \
  --image asia-south1-docker.pkg.dev/PROJECT/darbha/api:TAG \
  --region asia-southeast1 --allow-unauthenticated --min-instances 0 --memory 512Mi \
  --set-secrets DATABASE_URL=darbha-database-url:latest \
  --set-env-vars SUPABASE_URL=...,SITE_DOMAIN=darbha.info,CORS_ORIGINS=https://darbha.info
```

`DATABASE_URL` (pooled, port 6543) lives in Secret Manager. The custom domain is a
Cloud Run domain mapping (`gcloud beta run domain-mappings create --service darbha-api
--domain api.darbha.info`) — requires the domain verified in Search Console under the
same Google account.

For approval invite emails and for completing account deletions (without it, Delete
account returns 503), also store the Supabase service-role key as a secret and mount it
(plus allow the redirect):

```bash
# copy the key in Supabase first; it's read from the clipboard, never shown,
# and stripped of whitespace (a trailing newline breaks the auth header)
pbpaste | tr -d '[:space:]' | gcloud secrets create darbha-service-role-key --data-file=-
# secret access is granted per secret, as for darbha-database-url
gcloud secrets add-iam-policy-binding darbha-service-role-key \
  --member=serviceAccount:PROJECT_NUMBER-compute@developer.gserviceaccount.com \
  --role=roles/secretmanager.secretAccessor
gcloud run services update darbha-api --region asia-southeast1 \
  --update-secrets SUPABASE_SERVICE_ROLE_KEY=darbha-service-role-key:latest
```

Use `--update-secrets`, not a second `--set-secrets` flag — `--set-secrets` replaces the
whole set, so repeating it would silently unmount `DATABASE_URL` and break the API.
Then in Supabase **Auth → URL Configuration → Redirect URLs** add
`https://darbha.info/welcome`. For local testing, also set
`INVITE_REDIRECT_URL=http://localhost:3400/welcome` in `apps/api/.env` (the API defaults
the redirect to `https://<SITE_DOMAIN>/welcome`) and allow-list that localhost URL too.

Note the deploy asymmetry: the web app auto-deploys on every push to `main` (Vercel),
but the API is deployed manually. The `gcloud run deploy` above is for creating the
service: its `--set-secrets` / `--set-env-vars` remove every secret and variable already
there, so running it again would unmount `SUPABASE_SERVICE_ROLE_KEY` (invites fail, Delete
account returns 503). To redeploy, build as above and pass only the new image — the new
revision keeps the existing secrets and env vars:

```bash
gcloud builds submit --config cloudbuild.yaml --substitutions=_TAG=$(git rev-parse --short HEAD) .
gcloud run deploy darbha-api --region asia-southeast1 \
  --image asia-south1-docker.pkg.dev/PROJECT/darbha/api:TAG
```

Change one value later with `--update-env-vars` / `--update-secrets`, never the `--set-*`
flags.

Because a push to `main` ships the web at once, a change that spans the database, the
API and the web (account deletion, migration `0005_account_deletion`, is one) goes out
in this order, pushing to `main` last:

1. Run the migration: `pnpm --filter @darbha/db migrate:deploy` (the new API reads the
   new column and fails without it).
2. Build and deploy the API as above.
3. Push the web commit to `main`.

Pushed early, the web calls routes the old API doesn't have: Settings falls back to the
email route, but the admin Deletions page just shows the API's 404.

### 3. Web -> Vercel

- Import the repo, set the project root to `apps/web` (build config in `apps/web/vercel.json`).
- Env vars: `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SITE_DOMAIN`, `NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- Domains: add `darbha.info` **and** `*.darbha.info` to the project (buying ≠ attaching —
  both entries are needed). The domain lives on Vercel's nameservers, which is what makes
  the `*.darbha.info` wildcard certificate automatic.
- DNS (managed in Vercel): one explicit record peels the API off the wildcard —
  `CNAME api -> ghs.googlehosted.com` (explicit records beat `*`, so `api` routes to
  Cloud Run while every writer subdomain stays on Vercel).

## API surface (prefix `/v1`)

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/tenants` | public | Active tenants (gallery cards) |
| GET | `/tenants/:slug` | public | Tenant + published works (subdomains) |
| GET | `/tenants/me` | signed-in | Caller's role + own tenant + `siteShared` (another account has the same site) + `deletionRequestedAt` (ISO or null; drives the dashboard) |
| GET | `/tenants/all` | admin | Every tenant incl. hidden |
| POST/PATCH/DELETE | `/tenants` | admin (writers may PATCH their own) | Manage sites |
| GET/POST/PATCH/DELETE | `/works` | writer/admin | CRUD works (writers scoped to their tenant) |
| POST | `/tenants/:id/invite` | admin | Email a writer their login invite for a site |
| GET / POST | `/works/:id/claps` | public | Read / add claps (50 per reader) |
| GET | `/feed?days=30` | public | Works published recently, across writers (the app's home feed) |
| POST | `/applications` | public | Apply for a subdomain |
| GET / PATCH | `/applications` | admin | Review; approving creates the tenant |
| POST / DELETE | `/account/deletion-request` | signed-in | Ask for / cancel deletion of your own account (an admin completes it within 7 days) |
| GET | `/account/deletion-requests` | admin | Pending deletion requests, oldest first |
| POST | `/account/deletion-requests/:userId/complete` | admin | Delete the login, their photos, their site (unless another writer shares it), their application and profile; an admin can't complete their own request |
| GET | `/health` | public | Liveness |
