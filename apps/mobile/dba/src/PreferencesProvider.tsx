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

import {
  DEFAULT_PREFS,
  loadHiddenWriters,
  loadPrefs,
  saveHiddenWriters,
  savePref,
  type AccentName,
  type Appearance,
  type FeedWindow,
  type HiddenWriter,
  type Prefs,
} from '@/lib/prefs';

interface PreferencesValue extends Prefs {
  /** False until the stored choices have been read — the root layout holds the splash until then. */
  ready: boolean;
  setAppearance: (value: Appearance) => void;
  setAccent: (value: AccentName) => void;
  setFeedWindow: (value: FeedWindow) => void;
  /**
   * Writers this reader has hidden, oldest first. On this device only: their work
   * drops out of the feed and the gallery here, and nothing is sent to the server.
   */
  hiddenWriters: HiddenWriter[];
  isHidden: (slug: string) => boolean;
  hideWriter: (slug: string, name: string) => void;
  showWriter: (slug: string) => void;
}

const PreferencesContext = createContext<PreferencesValue | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [ready, setReady] = useState(false);
  const [hiddenWriters, setHiddenWriters] = useState<HiddenWriter[]>([]);
  // The latest list, for the callbacks below: they must build on what was just saved, not on a stale render.
  const hiddenRef = useRef<HiddenWriter[]>([]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadPrefs(), loadHiddenWriters()]).then(([loaded, hidden]) => {
      if (cancelled) return;
      setPrefs(loaded);
      hiddenRef.current = hidden;
      setHiddenWriters(hidden);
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

  const commitHidden = useCallback((next: HiddenWriter[]) => {
    hiddenRef.current = next;
    setHiddenWriters(next);
    void saveHiddenWriters(next);
  }, []);

  const hideWriter = useCallback(
    (slug: string, name: string) => {
      if (hiddenRef.current.some((w) => w.slug === slug)) return;
      commitHidden([...hiddenRef.current, { slug, name }]);
    },
    [commitHidden],
  );

  const showWriter = useCallback(
    (slug: string) => {
      if (!hiddenRef.current.some((w) => w.slug === slug)) return;
      commitHidden(hiddenRef.current.filter((w) => w.slug !== slug));
    },
    [commitHidden],
  );

  const value = useMemo<PreferencesValue>(
    () => ({
      ...prefs,
      ready,
      setAppearance: (v) => update('appearance', v),
      setAccent: (v) => update('accent', v),
      setFeedWindow: (v) => update('feedWindow', v),
      hiddenWriters,
      isHidden: (slug) => hiddenWriters.some((w) => w.slug === slug),
      hideWriter,
      showWriter,
    }),
    [prefs, ready, update, hiddenWriters, hideWriter, showWriter],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): PreferencesValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used within PreferencesProvider');
  return ctx;
}
