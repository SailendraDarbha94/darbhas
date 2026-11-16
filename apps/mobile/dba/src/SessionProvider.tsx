import type { Session } from '@supabase/supabase-js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { adminApi, ApiError } from '@/lib/api';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';
import type { Me } from '@/lib/types';

interface SessionValue {
  /** False when the Supabase env isn't set — the studio explains instead of crashing. */
  configured: boolean;
  session: Session | null;
  /** True until the stored session has been read. */
  loading: boolean;
  token: string | null;
  /** Role + own site from GET /tenants/me; null until loaded, or if the API is down. */
  me: Me | null;
  isAdmin: boolean;
  /** Resolves to an error message, or null on success. */
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  /** Re-fetch /tenants/me — e.g. after My Site is saved. */
  refreshMe: () => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

/** Only a rejected token means the role is really unknown; a network blip keeps the last known profile. */
function isAuthFailure(e: unknown): boolean {
  return e instanceof ApiError && (e.status === 401 || e.status === 403);
}

/** GET /tenants/me: the profile, null if the token was rejected, undefined if the API couldn't say. */
async function loadMe(token: string): Promise<Me | null | undefined> {
  try {
    return await adminApi.me(token);
  } catch (e) {
    return isAuthFailure(e) ? null : undefined;
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const configured = isSupabaseConfigured();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(configured);
  // Fetched for the current token; exposed as null whenever there is no token,
  // and cleared on sign-out so the next account never inherits this role.
  const [meState, setMe] = useState<Me | null>(null);
  // Every /tenants/me fetch takes the next number, and a reply may set `me`
  // only if it is newer than the last reply that did: a slow reply can't
  // overwrite a fresher profile, and a newer fetch that fails leaves an older
  // answer in place. Signing out moves both past every fetch still on its way.
  const meRequest = useRef(0);
  const meApplied = useRef(0);

  useEffect(() => {
    if (!configured) return;
    const supabase = getSupabase();
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      if (!next) {
        meApplied.current = ++meRequest.current;
        setMe(null);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [configured]);

  const token = session?.access_token ?? null;
  const me = token ? meState : null;

  /** Sets `me` from reply `id`, unless the API couldn't say or a newer reply already did. */
  const applyMe = useCallback((id: number, next: Me | null | undefined) => {
    if (next === undefined || id <= meApplied.current) return;
    meApplied.current = id;
    setMe(next);
  }, []);

  const refreshMe = useCallback(async () => {
    if (!token) {
      meApplied.current = ++meRequest.current;
      setMe(null);
      return;
    }
    const id = ++meRequest.current;
    applyMe(id, await loadMe(token));
  }, [token, applyMe]);

  useEffect(() => {
    if (!token) return;
    const id = ++meRequest.current;
    void loadMe(token).then((next) => applyMe(id, next));
  }, [token, applyMe]);

  const value = useMemo<SessionValue>(
    () => ({
      configured,
      session,
      loading,
      token,
      me,
      isAdmin: me?.role === 'admin',
      signIn: async (email, password) => {
        if (!configured) return 'Sign-in is not configured in this build.';
        const { error } = await getSupabase().auth.signInWithPassword({ email, password });
        return error ? error.message : null;
      },
      signOut: async () => {
        if (!configured) return;
        await getSupabase().auth.signOut();
      },
      refreshMe,
    }),
    [configured, session, loading, token, me, refreshMe],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used within SessionProvider');
  return ctx;
}
