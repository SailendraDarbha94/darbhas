# CLAUDE.md

Darbha is the Darbha family's writing platform: a Next.js site with a subdomain per writer, a
NestJS API on Supabase Postgres, and an Expo phone app. [README.md](README.md) covers the
layout, local setup, the API routes and the deploy steps. Read it before a change that spans
more than one app.

## Two projects in one repo

- `apps/web`, `apps/api` and `packages/*` are one pnpm workspace, run through Turbo from the
  repo root.
- `apps/mobile/dba` is a separate npm project and not a workspace member. Install and run its
  commands with npm from inside that folder.
- `apps/mobile/dba/lib/types.ts` is a hand-kept copy of `packages/types`. Change both together.

## Checks

Run the ones for what you touched before calling a change done.

| Where | Command |
| --- | --- |
| Repo root (web, API, packages) | `pnpm typecheck` |
| `apps/mobile/dba` | `npm run typecheck` and `npm run lint` |

There are no automated tests, and only the phone app has a lint script (`pnpm lint` at the
root runs nothing). A change in behaviour has to be tried: `pnpm dev:site` for the web and
API, a development build for the app. If you could not try it, say so.

## Code style

- Do not run Prettier or any other formatter. The code is formatted by hand; match the file
  you are in.
- Commit subjects are lowercase, `area: what changed` (for example
  `darbha app: hide this writer`).

## Shipping

- Every push to `main` deploys the website to production through Vercel. The API is deployed
  by hand and the app is built on EAS, so neither moves when `main` does.
- A change that touches the database, the API and the web ships in that order: migration, API
  deploy, then the web push. The README's Deploy section explains why.
- Redeploy the API with `--image` only, and always pass `--region asia-southeast1`. Never put
  `--set-secrets` or `--set-env-vars` on a redeploy: they remove every value already there.
- The owner runs production steps: `gcloud` deploys, EAS builds and submits, migrations
  against the live database, and anything in the Supabase, Vercel, Google Cloud, App Store
  Connect or Play Console dashboards. Prepare the command or the values and hand them over.
- To delete production data, write the SQL and hand it over. Do not run it.
- Never write a password, key or token into a file, a commit or a message. `.env` files are
  ignored by git; only `.env.example` is tracked.

## Phone app (`apps/mobile/dba`)

- [DESIGN.md](apps/mobile/dba/DESIGN.md) is the design brief and build contract. Follow it,
  and update it when a rule changes.
- [store/LISTING.md](apps/mobile/dba/store/LISTING.md) holds every store answer, the review
  notes and the order of steps for both stores. The store name is "Darbhas"; the name under
  the icon and inside the app is "Darbha".
- If you change what the app collects, update the privacy answers in `store/LISTING.md` and
  `ios.privacyManifests` in `app.json` together.
- Three settings exist only so an App Store upload passes Apple's processing. The app's
  [README](apps/mobile/dba/README.md) lists them; leave them in.
- In `app.json`, `./plugins/with-unused-permission-notices` has to stay listed before
  `expo-image-picker`.

### Building for iOS on a Mac

- `npx expo prebuild -p ios` wipes `ios/`, including `ios/build`, so the next build is a full
  one. `ios/` is not tracked.
- `pod install` fails with a Unicode error unless `LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8` is
  set.
- EAS environment variables hold the two public Supabase values; `eas.json` holds the API URL
  and the site domain.

## Web UI

Read [.claude/skills/ui-developer/SKILL.md](.claude/skills/ui-developer/SKILL.md) before
building or restyling a page or component.
