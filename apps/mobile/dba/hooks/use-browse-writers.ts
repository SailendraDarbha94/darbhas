import { useNavigation } from 'expo-router';
import { useCallback } from 'react';

/**
 * Opens the Writers tab on its gallery, from any screen inside a tab.
 *
 * Not `router.navigate('/writers')`: the Writers tab is a stack, and that
 * pushes a second gallery on top whenever the tab is deeper than its first
 * screen (leaving, say, a "no writer here" page underneath for Back to find).
 * Navigating the tabs navigator with `pop: true` returns to the gallery that's
 * already there instead.
 */
export function useBrowseWriters(): () => void {
  const navigation = useNavigation();
  return useCallback(() => {
    navigation.getParent()?.navigate('writers', { screen: 'index', pop: true });
  }, [navigation]);
}
