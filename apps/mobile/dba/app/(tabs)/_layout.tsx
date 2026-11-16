import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { Platform } from 'react-native';

import { useAppTheme } from '@/hooks/use-app-theme';

/**
 * Screens pad themselves for the status bar and the tab bar (ScreenScroll reads
 * the safe-area insets), so on iOS the tabs must never also switch a screen's
 * scroll view to automatic content insets — that doubles the padding. Android
 * keeps the default, which lifts content above the Material bar.
 */
const MANUAL_INSETS = Platform.OS === 'ios';

/**
 * The system tab bar — liquid glass on iOS 26, Material on Android — with
 * the app's accent as its tint. Icons: SF Symbols on iOS, Material on Android.
 *
 * Home, Writers and Studio are stacks, so writers' pages and works open under
 * the bar instead of covering it.
 *
 * Not `minimizeBehavior="onScrollDown"`: tried and dropped. UIKit tracks the
 * scroll view at the bottom of a tab's stack, so the bar shrank on the feed but
 * not on a pushed work, and in the iOS 26.2 simulator it never came back on
 * scroll-up — only on a tap.
 */
export default function TabLayout() {
  const { colors } = useAppTheme();

  return (
    <NativeTabs tintColor={colors.accent} iconColor={{ default: colors.muted, selected: colors.accent }}>
      <NativeTabs.Trigger name="(home)" disableAutomaticContentInsets={MANUAL_INSETS}>
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="writers" disableAutomaticContentInsets={MANUAL_INSETS}>
        <NativeTabs.Trigger.Label>Writers</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person.2', selected: 'person.2.fill' }} md="groups" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="studio" disableAutomaticContentInsets={MANUAL_INSETS}>
        <NativeTabs.Trigger.Label>Studio</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="square.and.pencil" md="edit_square" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings" disableAutomaticContentInsets={MANUAL_INSETS}>
        <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'gearshape', selected: 'gearshape.fill' }} md="settings" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
