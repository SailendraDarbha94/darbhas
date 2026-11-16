import { useMemo } from 'react';

import { buildTheme, type AppTheme, type Scheme } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { usePreferences } from '@/src/PreferencesProvider';

/** The app theme: the phone's light/dark (or the reader's override) plus their chosen accent. */
export function useAppTheme(): AppTheme {
  const system = useColorScheme();
  const { appearance, accent } = usePreferences();
  const scheme: Scheme = appearance === 'system' ? (system ?? 'light') : appearance;
  return useMemo(() => buildTheme(scheme, accent), [scheme, accent]);
}
