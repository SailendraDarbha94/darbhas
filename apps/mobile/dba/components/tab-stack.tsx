import { Stack } from 'expo-router';
import type { PropsWithChildren } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useAppTheme } from '@/hooks/use-app-theme';

/**
 * Safe-area insets that are true *inside* a tab. On Android the tabs lift
 * their content above the Material bar with a native SafeAreaView, but the
 * insets hooks still read the whole window, so ScreenScroll would pad for the
 * navigation bar a second time; a provider here measures the tab's own frame
 * (bottom 0, top the status bar). iOS already gets one per tab from expo-router.
 */
export function TabSafeArea({ children }: PropsWithChildren) {
  return Platform.OS === 'android' ? <SafeAreaProvider>{children}</SafeAreaProvider> : children;
}

/**
 * The stack inside a tab. Everything pushed here keeps the tab bar beneath
 * it; sibling route files register themselves, nothing is enumerated.
 */
export function TabStack() {
  const { colors } = useAppTheme();

  return (
    <TabSafeArea>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
    </TabSafeArea>
  );
}
