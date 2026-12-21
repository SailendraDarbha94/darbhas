import AsyncStorage from '@react-native-async-storage/async-storage';

/** Everything the app remembers on the device. Each key holds one small value. */
const KEYS = {
  appearance: 'darbha:appearance',
  accent: 'darbha:accent',
  feedWindow: 'darbha:feed-window',
  /** Anonymous reader id for claps — created on the first clap, never before. */
  visitor: 'darbha:visitor',
  /** Writers this reader has hidden: a JSON list, kept on the device and sent nowhere. */
  hiddenWriters: 'darbha:hidden-writers',
} as const;

export type Appearance = 'system' | 'light' | 'dark';
export type AccentName = 'bronze' | 'sage' | 'plum';
export type FeedWindow = 'week' | 'month';

export interface Prefs {
  appearance: Appearance;
  accent: AccentName;
  feedWindow: FeedWindow;
}

export const DEFAULT_PREFS: Prefs = { appearance: 'system', accent: 'bronze', feedWindow: 'week' };

function pick<T extends string>(value: string | null, allowed: readonly T[], fallback: T): T {
  return value && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

export async function loadPrefs(): Promise<Prefs> {
  try {
    const [appearance, accent, feedWindow] = await AsyncStorage.multiGet([
      KEYS.appearance,
      KEYS.accent,
      KEYS.feedWindow,
    ]);
    return {
      appearance: pick(appearance[1], ['system', 'light', 'dark'], DEFAULT_PREFS.appearance),
      accent: pick(accent[1], ['bronze', 'sage', 'plum'], DEFAULT_PREFS.accent),
      feedWindow: pick(feedWindow[1], ['week', 'month'], DEFAULT_PREFS.feedWindow),
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export async function savePref<K extends keyof Prefs>(key: K, value: Prefs[K]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS[key], value);
  } catch {
    // Storage unavailable: the choice still applies for this session.
  }
}

/** A writer the reader has chosen not to see. The name is kept so Settings can list them offline. */
export interface HiddenWriter {
  slug: string;
  name: string;
}

function isHiddenWriter(value: unknown): value is HiddenWriter {
  if (typeof value !== 'object' || value === null) return false;
  const w = value as Record<string, unknown>;
  return typeof w.slug === 'string' && w.slug.length > 0 && typeof w.name === 'string';
}

export async function loadHiddenWriters(): Promise<HiddenWriter[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.hiddenWriters);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(isHiddenWriter) : [];
  } catch {
    return [];
  }
}

export async function saveHiddenWriters(list: HiddenWriter[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.hiddenWriters, JSON.stringify(list));
  } catch {
    // Storage unavailable: the choice still applies for this session.
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function uuidV4(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  const b = new Uint8Array(16);
  if (c && typeof c.getRandomValues === 'function') c.getRandomValues(b);
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** The reader id if this device has ever clapped; never creates one. */
export async function getStoredReaderId(): Promise<string | null> {
  try {
    const v = await AsyncStorage.getItem(KEYS.visitor);
    return v && UUID_RE.test(v) ? v : null;
  } catch {
    return null;
  }
}

/** Created on the first clap only, so readers who just read store nothing. */
export async function ensureReaderId(): Promise<string> {
  const existing = await getStoredReaderId();
  if (existing) return existing;
  const id = uuidV4();
  try {
    await AsyncStorage.setItem(KEYS.visitor, id);
  } catch {
    // Storage blocked: claps still work for this session.
  }
  return id;
}
