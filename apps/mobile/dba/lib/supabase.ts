import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

// Public values (the anon key ships in the website bundle too) — no secrets.
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

let client: SupabaseClient | null = null;

/** False when the env isn't set — the studio then explains instead of crashing. */
export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

export function getSupabase(): SupabaseClient {
  if (!client) {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
      throw new Error('EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY are not set');
    }
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    });
    // Supabase's React Native pattern: refresh the session only while the
    // app is in the foreground.
    const supabase = client;
    AppState.addEventListener('change', (state) => {
      if (state === 'active') supabase.auth.startAutoRefresh();
      else supabase.auth.stopAutoRefresh();
    });
  }
  return client;
}

function randomId(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 10)}`;
}

const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/gif': 'gif',
};

/**
 * Uploads a picked image to the public `media` bucket (same bucket and
 * `covers/` / `avatars/` prefixes as the website) and returns its public URL.
 */
export async function uploadMedia(
  uri: string,
  mimeType: string | undefined,
  prefix: 'covers' | 'avatars',
): Promise<string> {
  const supabase = getSupabase();
  const res = await fetch(uri);
  const bytes = await res.arrayBuffer();
  const contentType = mimeType ?? res.headers.get('content-type') ?? 'image/jpeg';
  const ext = EXT_BY_MIME[contentType] ?? uri.split('?')[0].split('.').pop() ?? 'jpg';
  const path = `${prefix}/${randomId()}.${ext}`;
  const { error } = await supabase.storage.from('media').upload(path, bytes, { contentType });
  if (error) throw error;
  return supabase.storage.from('media').getPublicUrl(path).data.publicUrl;
}
