"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Session } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase";
import { adminApi, type Me } from "@/lib/api";

interface SessionState {
  session: Session | null;
  loading: boolean;
  token: string | null;
  /** Role + own tenant from GET /tenants/me; null until loaded (or if the API is down). */
  me: Me | null;
  /**
   * True when the last fetch of `me` failed (it keeps its old value, which is
   * null if nothing has loaded yet); false once a fetch succeeds.
   */
  meError: boolean;
  /** Re-fetch `me` after something it reflects changed; keeps the old value on failure. */
  refreshMe: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState<Me | null>(null);
  const [meError, setMeError] = useState(false);

  useEffect(() => {
    const supabase = getSupabase();
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const token = session?.access_token ?? null;
  // The token a refreshMe() result must still match, so a late response can't
  // land after sign-out or a switch to another account.
  const tokenRef = useRef(token);

  useEffect(() => {
    tokenRef.current = token;
    if (!token) {
      setMe(null);
      setMeError(false);
      return;
    }
    let cancelled = false;
    adminApi
      .me(token)
      .then((m) => {
        if (cancelled) return;
        setMe(m);
        setMeError(false);
      })
      .catch(() => {
        if (cancelled) return;
        setMe(null);
        setMeError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const refreshMe = useCallback(async () => {
    if (!token) return;
    try {
      const m = await adminApi.me(token);
      if (tokenRef.current !== token) return;
      setMe(m);
      setMeError(false);
    } catch {
      // Keep what we had: a blip shouldn't hide the admin nav.
      if (tokenRef.current === token) setMeError(true);
    }
  }, [token]);

  const value = useMemo<SessionState>(
    () => ({
      session,
      loading,
      token,
      me,
      meError,
      refreshMe,
      signIn: async (email, password) => {
        const { error } = await getSupabase().auth.signInWithPassword({ email, password });
        return error ? error.message : null;
      },
      signOut: async () => {
        await getSupabase().auth.signOut();
      },
    }),
    [session, loading, token, me, meError, refreshMe],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionState {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside SessionProvider");
  return ctx;
}
