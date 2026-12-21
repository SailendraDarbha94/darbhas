# Darbha — the family's writing, in app form

The darbha.info website as a native app: a reader's feed of what the family has published,
every writer's page and works (with claps), and the writers' studio — sign in, write and
publish, edit your site, and (for the admin) review applications and manage sites.

Expo SDK 57 + expo-router (system tab bar), "Liquid Glass" over a warm gradient ground,
Fraunces for Latin text and Noto Serif Telugu for Telugu — the same design system as the web.
Content comes from the darbha.info NestJS API; sign-in and photo uploads go through Supabase.

> Standalone npm project — deliberately **not** a pnpm workspace member, so Metro never
> fights the monorepo's hoisted layout. Install with npm here. `lib/types.ts` is a hand-kept
> mirror of `packages/types`; keep them in step.

## Run it

```bash
cd apps/mobile/dba
npm install
cp .env.example .env      # fill in the two public Supabase values (same as apps/web/.env)
npm run start             # scan the QR with a development build
```

The app uses native modules (image picker, date picker, blur), so it needs a development
build rather than Expo Go: `npx expo run:ios` / `npx expo run:android`, or an EAS
`development` build. The local API must be running (`pnpm dev:site` from the repo root).
For a phone on the same Wi-Fi, set `EXPO_PUBLIC_API_URL` in `.env` to your machine's LAN IP —
`localhost` on a phone points at the phone itself.

## Tabs

- **Home** — works published this week / this month across every writer, each card in its
  writer's palette. Tap through to read.
- **Writers** — the gallery (Darbha Babu Rao's memorial site first) → a writer's page (hero,
  Life, works) → a work (body, claps, previous/next). A writer's page and every work end
  with "Hide this writer": the reader's own block, kept on the phone, which takes that
  writer out of the feed and the gallery.
- **Studio** — sign in with your writer login. Works (write, edit, publish, delete, cover
  photos, Markdown help + preview), My Site (identity, photo, theme, font, Life profile).
  Admins also get Applications (approve → site + invite email), Sites (theme, visibility,
  invite a writer) and Deletion requests (complete an account deletion).
- **Settings** — appearance (system / light / dark, three accents), account (change password,
  delete my account, sign out), hidden writers (show again), help & support and legal links.

## Structure

- `app/` — expo-router routes: `(tabs)/` (`(home)/`, `writers/`, `studio/…` stacks, `settings`)
  and the `apply` modal. Writers' pages and works open inside the Home and Writers tabs;
  their screens are in `components/screens/`
- `components/` — glass primitives (GlassCard, GlassHeader, GlassButton, GlassInput, Segmented,
  Screen, …), cards, the Markdown renderer, the clap button, `studio/` and `settings/` forms
- `constants/theme.ts` — design tokens: app theme (light/dark × accent) and the five writer
  palettes ported from `packages/ui`
- `lib/` — `api.ts` (API client), `types.ts`, `supabase.ts` (auth + uploads), `prefs.ts`
  (on-device choices, anonymous reader id for claps)
- `src/` — PreferencesProvider, SessionProvider, ToastProvider
- `DESIGN.md` — the art direction and build contract every screen follows

## Builds

`eas.json` has development / preview (Android APK) / production profiles pointing at the
live API. The public Supabase URL and anon key are EAS environment variables on the project
(`eas env:list --environment preview`), not committed. Build an installable APK with:

```bash
eas build --platform android --profile preview
```

The app id is `com.sailendra.darbha.app` (Android package and iOS bundle id). The project
slug stays `dba` so the EAS project link is unchanged.

Three settings exist only so an App Store upload passes Apple's processing; leave them in:

- `package.json` → `expo.autolinking.buildFromSource: ["expo-image"]`. Expo's precompiled
  ExpoImage vendors SDWebImage without a privacy manifest (ITMS-91061); built from source,
  `SDWebImage.bundle/PrivacyInfo.xcprivacy` is in the app.
- `plugins/with-unused-permission-notices.js`. The photo picker's native code references
  the camera, so the binary needs camera and microphone purpose strings (ITMS-90683) even
  though the app never asks for either. It must stay listed before `expo-image-picker`.
- `app.json` → `ios.privacyManifests`. The collected data types must match the App Privacy
  answers in `store/LISTING.md`; change both together.

The App Store and Play steps, listing text and review notes are in `store/LISTING.md`.
