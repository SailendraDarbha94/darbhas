import { useSyncExternalStore } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

const subscribe = () => () => {};

/**
 * To support static rendering, this value needs to be re-calculated on the
 * client side for web: the server snapshot is always "light", the client's is
 * the real scheme. Normalizes RN 0.86's 'unspecified' away, like the native hook.
 */
export function useColorScheme(): 'light' | 'dark' | null {
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  const scheme = useRNColorScheme();
  const normalized = scheme === 'dark' ? 'dark' : scheme === 'light' ? 'light' : null;
  return hydrated ? normalized : 'light';
}
