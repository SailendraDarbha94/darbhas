# Darbha app — design brief and build contract

The darbha.info website, in app form: a reader's app for the family's writing, and the
writers' studio. One identity, carried over from the web: **Liquid Glass** over a warm
gradient ground, **Fraunces** serif everywhere, Noto Serif Telugu for Telugu, the **❦
fleuron** as the signature mark, writers' pages in *their* site palette.

## Art direction (do not drift)

- **Editorial, not app-generic.** Serif type carries hierarchy; eyebrow labels are small
  uppercase tracked Fraunces SemiBold in the accent. No Inter, no system sans, no emoji as
  icons, no purple-gradient SaaS look, no "hero + three cards".
- **Glass with restraint.** `GlassCard` is the only surface. Cards sit on the gradient ground;
  never stack glass on glass. Headers are full-bleed accent gradients (`GlassHeader`).
- **Writers' pages wear the writer's palette.** `paletteFor(tenant.theme)` → use its `ground`
  for the screen, its `glass` on cards (`<GlassCard palette={…}>`), `accent`/`text`/`muted`
  for type. The *reader's* accent choice must not leak onto a writer's page.
- **The app's own screens use the app theme** (`useAppTheme()`): Home, Writers gallery,
  Studio, Settings. A writer's *card* on those screens (`FeedCard`, `TenantCard`) takes
  `cardPaletteFor(tenant.theme, scheme)`: their palette by day, its night variant when the app
  is dark, so a light card never glows on the dark ground. Their own pages stay in their palette
  whatever the reader's appearance.
- **Signature element:** the fleuron. A row of three `❦ ❦ ❦` (accent, 55% opacity, letter-
  spaced) separates a hero from content, exactly as on the web. Section titles use
  `SectionHeading` (serif title + fading hairline, optional genre glyph).
- **Motion:** one entrance per screen at most (reanimated `FadeInUp`), pressed states scale
  0.97. Respect reduced motion (`useReducedMotion` from reanimated) by skipping animations.
- **Copy:** authored, warm, specific. Empty states say what's going on *and* what to do.
  Errors never show raw stack text; network failures say "Couldn't reach darbha.info…".

## Tokens — `constants/theme.ts`

- `useAppTheme()` → `{ scheme, accentName, colors, glass }`.
  `colors`: bg, surface, text, muted, accent, onAccent, accentSoft, border, danger, success, focus.
  `glass`: surface (iOS translucent), solid (Android opaque), border, highlight, tint, shadow
  (CSS `box-shadow` string), gradient (3-stop ground), headerGradient (3-stop accent).
- `FONTS` (serif, serifItalic, serifMedium, serifSemiBold, serifSemiBoldItalic, serifBold,
  telugu, teluguSemiBold, teluguBold, mono) and `fontFor(lang, weight)`.
- `SPACE` (4/8/12/16/20/24/32/40), `RADIUS` (sm 10, md 16, lg 20, xl 24, pill), `TYPE` scale,
  `MOTION` durations.
- `paletteFor(theme)` → `WriterPalette` (bg, surface, text, muted, accent, gradient[2], dark,
  ground[3], glass). `cardPaletteFor(theme, scheme)` → the same, night-adjusted for cards on the
  app's dark screens. `WRITER_PALETTES`, `ACCENTS`, `ACCENT_NAMES`.

## Primitives — `components/`

| Component | Use |
| --- | --- |
| `Screen` / `ScreenScroll` | Root of every screen: gradient ground (+ optional writer `ground`), scroll with pull-to-refresh, `header` slot. |
| `GlassHeader` | Full-bleed gradient header: `title`, `subtitle`, `eyebrow`, `onBack`, `gradient` override, `lang`, `right`. |
| `GlassCard` | The surface. `padded`, `palette` (writer glass), `intensity`. No internal padding unless `padded`. Its shadow is `glass.shadow` as a `boxShadow` on iOS (a `shadowOpacity` shadow would be clipped by the card's `overflow: 'hidden'`), elevation on Android. Anything else that clips and wants a shadow does the same. |
| `GlassButton` | `variant` primary/secondary/ghost/danger, `loading`, `disabled`, `block`, `small`, `accent`. 44pt+. |
| `GlassInput` | Labelled TextInput: `label`, `hint`, `error`, `helper`, `mono`, `lang`, `multiline`. |
| `Segmented` | Pill of exclusive choices (radiogroup semantics). |
| `SectionHeading` | Serif title + hairline; `glyph`, `accent`, `color`, `right`. |
| `EmptyState` | Empty / error / offline: `glyph`, `title`, `body`, `actionLabel`, `onAction`, `busy`. |
| `Avatar` | Round photo or glyph fallback: `uri`, `glyph`, `size`, `accent`, `border`. |
| `TagPill` | Accent chip: `label`, `accent`, `solid`. |
| `Wordmark` | "❦ Darbha". |
| `ThemedText` | All text. `type` default/display/title/subtitle/label/muted/link, `color`, `lang`. |
| `Markdown` | Body renderer (`body`, `fontFamily`, `fontSize`, `lineHeight`) — being extended. |
| `GlassPill` | Small floating glass control ("← Back", "Open on the web"): `label`, `onPress`, `palette`. |
| `SkeletonLine` / `usePulse` (`components/skeleton`) | Loading stand-ins; pulse is static under reduced motion. |

## Data — `lib/`

- `lib/api.ts`: `getTenants()` (featured first), `getTenantBySlug(slug)`, `getFeed(days)`,
  `getClaps`/`sendClaps`, `submitApplication`, `adminApi.*` (me, listApplications,
  reviewApplication, listAllTenants, updateTenant, inviteWriter, listWorks, getWork,
  createWork, updateWork, deleteWork, requestDeletion, cancelDeletion, listDeletionRequests,
  completeDeletion), `ApiError`, `isOffline(e)`, `tenantUrl`, `workUrl`,
  `PRIVACY_URL`, `TERMS_URL`, `SUPPORT_URL`, `DELETE_ACCOUNT_URL`, `CONTACT_EMAIL`, `SITE_DOMAIN`.
- `lib/types.ts`: domain types + `WORK_TYPES`, `WORK_LANGS`, `THEME_PRESETS`, `GENRE_LABELS`,
  `GENRE_NOUNS`, `GENRE_GLYPHS`, `FLEURON`, `SITE_FONTS`, `MAX_CLAPS_PER_READER`,
  `DELETION_GRACE_DAYS`, `formatDate`.
- `lib/supabase.ts`: `getSupabase()`, `isSupabaseConfigured()`, `uploadMedia(uri, mimeType, 'covers'|'avatars')`.
- `lib/prefs.ts`: `getStoredReaderId()`, `ensureReaderId()` (claps), prefs types.
- Providers (`src/`): `useSession()` → `{ configured, session, loading, token, me, isAdmin,
  signIn, signOut, refreshMe }`; `useToast()` → `{ success(msg, action?), error(msg) }`;
  `usePreferences()` → `{ appearance, accent, feedWindow, set… , ready, hiddenWriters, isHidden,
  hideWriter, showWriter }`.

## Routes — `app/`

- `(tabs)/_layout.tsx` — system tab bar (NativeTabs): `(home)`, `writers` and `studio` are
  Stack directories (`components/tab-stack`), `settings`. Screens pad for the bar themselves:
  `ScreenScroll` reads safe-area insets, which inside a tab already account for the bar (expo-router
  gives each iOS tab its own provider; on Android `TabSafeArea` does — `TabStack` includes it, and a
  tab that isn't a stack, like Settings, wraps itself in it).
- Writers' pages and works open *inside* a tab so the bar stays beneath them. The screens live
  in `components/screens/` (`WriterScreen`, `WorkScreen`, taking `tab: 'home' | 'writers'`);
  each tab mounts them with thin route files: Home at `writer/[slug]` and `work/[slug]/[id]`,
  Writers at `writers/[slug]` and `writers/[slug]/[id]`. Build hrefs with
  `readerRoutes(tab)` (`lib/reader-routes`) so links stay in the tab they were opened from. To
  send someone to the gallery use `useBrowseWriters()` (pops the Writers tab back to it), not
  `router.navigate('/writers')`, which stacks a second gallery. Pages stay mounted in their tab, so
  `use-public-data` hooks and `ClapButton` refresh on focus, not just on mount.
- A work page ends with Share and a muted "Report a concern" link: Mail to `CONTACT_EMAIL`, title and URL filled in.
- **Hiding a writer** is the reader's own block, kept on the device (`lib/prefs`, nothing sent). A
  writer's page and every work end with `HideWriterLink` ("Hide this writer" / "Show this writer
  again"). Any list of writers or their works on the app's own screens must filter with
  `isHidden(slug)` before counting or showing, as Home and the gallery do, and show
  `HiddenWritersNote` under it. Settings lists hidden writers with "Show again".
- `apply.tsx` — modal over the tabs.
- Studio stack: `(tabs)/studio/_layout.tsx` (Stack, headerShown false), `index` (sign-in or
  overview), `works/index`, `works/new`, `works/[id]`, `site`, `applications`, `sites`,
  `deletions` (admin: account-deletion requests).
- Navigate with `useRouter().push(readerRoutes(tab).writer(slug))` etc. Typed routes are
  regenerated by `expo start`; don't fight stale `.expo/types`.

## Rules for every screen

- Loading, empty, error (with retry) and offline states, all via `EmptyState`/skeleton copy.
- Every pressable ≥ 44pt, `accessibilityRole` + label; form errors inline and announced.
- Keyboard: forms inside `ScreenScroll` (`keyboardShouldPersistTaps="handled"`); use
  `KeyboardAvoidingView` behavior padding on iOS for long forms.
- Telugu: pass `lang` through to `ThemedText`/`GlassInput`/`Markdown` wherever a work's
  `lang` is known.
- Only touch files you own. Foundation files (`lib/`, `constants/`, `src/`, `components/`
  except those you're asked to create/extend, `app/_layout.tsx`, `app/(tabs)/_layout.tsx`)
  are fixed — if one needs a change, say so in your report instead of editing it.
