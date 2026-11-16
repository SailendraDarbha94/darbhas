/**
 * Domain types matching the darbha.info API — a hand-kept mirror of
 * packages/types, because this app is intentionally standalone (not a pnpm
 * workspace member) and can't import @darbha/types. Keep the two in step.
 */

export type WorkType = 'poem' | 'play' | 'talk' | 'travel' | 'essay' | 'other';
export type WorkLang = 'en' | 'te';
export type TenantStatus = 'active' | 'hidden';
export type ApplicationStatus = 'pending' | 'approved' | 'rejected';
export type ProfileRole = 'admin' | 'writer';
export type ThemePreset = 'ivory' | 'ink' | 'sage' | 'sand' | 'plum';

/** Per-writer visual theme stored as JSON on the tenant row. */
export interface TenantTheme {
  preset: ThemePreset;
  /** Optional accent override, hex. */
  accent?: string;
  fontStyle?: 'serif' | 'sans';
  /** Google font family for the website's Latin text (curated whitelist). */
  font?: string;
}

export interface TimelineEntry {
  period: string;
  title: string;
  detail?: string;
}

/** Optional structured biography — the "Life" section. */
export interface TenantProfile {
  roles?: string[];
  born?: { date?: string; place?: string };
  parents?: { father?: string; mother?: string };
  education?: TimelineEntry[];
  career?: TimelineEntry[];
}

export interface Tenant {
  id: string;
  slug: string;
  displayName: string;
  tagline: string | null;
  genre: WorkType;
  bio: string | null;
  theme: TenantTheme;
  profile: TenantProfile | null;
  avatarUrl: string | null;
  status: TenantStatus;
  ownerUserId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WorkMedia {
  images?: string[];
  audio?: string[];
  video?: string[];
}

export interface Work {
  id: string;
  tenantId: string;
  type: WorkType;
  title: string;
  /** Markdown body. */
  body: string;
  /** "en" | "te" */
  lang: string;
  excerpt: string | null;
  coverUrl: string | null;
  media: WorkMedia;
  tags: string[];
  published: boolean;
  publishedAt: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

/** Tenant plus its published works, as served to writer pages. */
export interface TenantWithWorks extends Tenant {
  works: Work[];
}

/** The writer a feed item belongs to — enough to tint and label a card. */
export type FeedTenant = Pick<Tenant, 'id' | 'slug' | 'displayName' | 'genre' | 'theme' | 'avatarUrl'>;

/** A published work with its writer attached, for the home feed. */
export interface FeedWork extends Work {
  tenant: FeedTenant;
}

export interface Application {
  id: string;
  firstName: string;
  lastName: string;
  requestedSlug: string;
  email: string;
  phone: string;
  message: string | null;
  genre: WorkType;
  status: ApplicationStatus;
  createdAt: string;
}

/** GET /tenants/me — the signed-in caller's role and own site. */
export interface Me {
  role: ProfileRole;
  tenantId: string | null;
  tenant: Tenant | null;
  /**
   * When the caller asked for their account to be deleted; null if they haven't.
   * Optional because older API deploys don't send it — treat undefined as null.
   */
  deletionRequestedAt?: string | null;
  /**
   * True when another account also writes for the caller's site, so deleting
   * this account keeps the site. Older API deploys don't send it — treat
   * undefined as false.
   */
  siteShared?: boolean;
}

/** A pending account-deletion request, as listed to admins. */
export interface DeletionRequest {
  /** The Supabase auth user id (= profiles.id). */
  userId: string;
  /** From auth.users; null if the login is already gone. */
  email: string | null;
  role: ProfileRole;
  requestedAt: string;
  /** requestedAt + DELETION_GRACE_DAYS. */
  dueBy: string;
  /** The site linked to this account, if any. */
  tenant: { id: string; slug: string; displayName: string; workCount: number } | null;
  /** True when another account also writes for that site, so completing keeps the site. */
  siteShared: boolean;
}

/** Response of the writer's own request/cancel calls. */
export interface DeletionStatus {
  deletionRequestedAt: string | null;
  dueBy: string | null;
}

/** Response of an admin completing a deletion request. */
export interface DeletionResult {
  ok: true;
  deletedSite: boolean;
  removedImages: number;
  removedApplications: number;
}

/** GET/POST /works/:id/claps */
export interface ClapState {
  total: number;
  mine: number;
  max: number;
  /** This network has no room left on this work — further claps would be dropped. */
  limited: boolean;
}

/** Outcome of sending a writer their login invite. */
export interface InviteResult {
  sent: boolean;
  alreadyRegistered?: boolean;
  /** Present whenever the admin needs to do something by hand. */
  reason?: string;
}

/** PATCH /applications/:id — rejection returns just the application. */
export interface ReviewResult {
  application?: Application;
  tenant?: Tenant;
  invite?: InviteResult;
}

export const WORK_TYPES: WorkType[] = ['poem', 'play', 'talk', 'travel', 'essay', 'other'];
export const WORK_LANGS: WorkLang[] = ['en', 'te'];
export const THEME_PRESETS: ThemePreset[] = ['ivory', 'ink', 'sage', 'sand', 'plum'];
export const SLUG_REGEX = /^[a-z][a-z0-9-]{1,30}$/;
export const MAX_CLAPS_PER_READER = 50;

/**
 * How long an admin has to complete an account-deletion request. The app, the web
 * dashboard and the public /delete-account page all promise this many days.
 */
export const DELETION_GRACE_DAYS = 7;

export const GENRE_LABELS: Record<WorkType, string> = {
  poem: 'Poetry',
  play: 'Plays',
  talk: 'Talks',
  travel: 'Travel writing',
  essay: 'Essays',
  other: 'Writing',
};

/** Singular, for "a poem by …" style copy. */
export const GENRE_NOUNS: Record<WorkType, string> = {
  poem: 'poem',
  play: 'play',
  talk: 'talk',
  travel: 'travel piece',
  essay: 'essay',
  other: 'piece',
};

/** Typographic glyphs used on cards and headers; ︎ forces text (not emoji) presentation. */
export const GENRE_GLYPHS: Record<WorkType, string> = {
  poem: '✎︎', // ✎
  play: '❧︎', // ❧
  talk: '❞︎', // ❞
  travel: '✈︎', // ✈
  essay: '¶︎', // ¶
  other: '❦︎', // ❦
};

/** The site's fleuron — its favicon, and the app's signature mark. */
export const FLEURON = '❦︎';

/** Curated Google fonts a writer can pick for their website's Latin text. */
export interface SiteFont {
  family: string;
  label: string;
  category: 'serif' | 'sans';
}

export const SITE_FONTS: SiteFont[] = [
  { family: 'Fraunces', label: 'Fraunces', category: 'serif' },
  { family: 'Playfair Display', label: 'Playfair Display', category: 'serif' },
  { family: 'Lora', label: 'Lora', category: 'serif' },
  { family: 'Cormorant Garamond', label: 'Cormorant Garamond', category: 'serif' },
  { family: 'EB Garamond', label: 'EB Garamond', category: 'serif' },
  { family: 'Crimson Pro', label: 'Crimson Pro', category: 'serif' },
  { family: 'Libre Baskerville', label: 'Libre Baskerville', category: 'serif' },
  { family: 'Work Sans', label: 'Work Sans', category: 'sans' },
  { family: 'Source Sans 3', label: 'Source Sans 3', category: 'sans' },
  { family: 'Karla', label: 'Karla', category: 'sans' },
  { family: 'Manrope', label: 'Manrope', category: 'sans' },
  { family: 'Nunito Sans', label: 'Nunito Sans', category: 'sans' },
];

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** "6 July 2026" — the same deterministic format the website uses. */
export function formatDate(value: string | Date): string {
  const d = new Date(value);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
