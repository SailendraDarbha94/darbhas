import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import {
  DEFAULT_PREFS,
  loadPrefs,
  savePref,
  type AccentName,
  type Appearance,
  type FeedWindow,
  type Prefs,
} from '@/lib/prefs';

interface PreferencesValue extends Prefs {
  /** False until the stored choices have been read — the root layout holds the splash until then. */
  ready: boolean;
  setAppearance: (value: Appearance) => void;
  setAccent: (value: AccentName) => void;
  setFeedWindow: (value: FeedWindow) => void;
}

const PreferencesContext = createContext<PreferencesValue | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadPrefs().then((loaded) => {
      if (cancelled) return;
      setPrefs(loaded);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const update = useCallback(<K extends keyof Prefs>(key: K, value: Prefs[K]) => {
    setPrefs((prev) => ({ ...prev, [key]: value }));
    void savePref(key, value);
  }, []);

  const value = useMemo<PreferencesValue>(
    () => ({
      ...prefs,
      ready,
      setAppearance: (v) => update('appearance', v),
      setAccent: (v) => update('accent', v),
      setFeedWindow: (v) => update('feedWindow', v),
    }),
    [prefs, ready, update],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): PreferencesValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used within PreferencesProvider');
  return ctx;
}
