import type { PropsWithChildren, ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GradientBackground } from '@/components/gradient-background';
import { SPACE } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';

type ScreenProps = PropsWithChildren<{
  /** A writer's ground instead of the app's. */
  ground?: readonly [string, string, string];
}>;

/** Root of every screen: the gradient ground, then whatever you put on it. */
export function Screen({ children, ground }: ScreenProps) {
  return (
    <View style={styles.screen}>
      <GradientBackground colors={ground} />
      {children}
    </View>
  );
}

type ScreenScrollProps = ScrollViewProps & {
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Rendered above the scrolling content (a GlassHeader, typically). */
  header?: ReactNode;
  ground?: readonly [string, string, string];
  /** Spinner colour; defaults to the accent. */
  tint?: string;
  /** Android: the disc behind the spinner; defaults to the app's glass. Writer pages pass theirs. */
  refreshBackground?: string;
};

/** Screen + scroll view with pull-to-refresh and sensible padding. */
export function ScreenScroll({
  children,
  refreshing = false,
  onRefresh,
  header,
  ground,
  tint,
  refreshBackground,
  contentContainerStyle,
  ...rest
}: ScreenScrollProps) {
  const { colors, glass } = useAppTheme();
  const insets = useSafeAreaInsets();
  return (
    <Screen ground={ground}>
      {header}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: SPACE[8] + insets.bottom },
          !header && { paddingTop: insets.top + SPACE[4] },
          contentContainerStyle,
        ]}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={tint ?? colors.accent}
              colors={[tint ?? colors.accent]}
              progressBackgroundColor={refreshBackground ?? glass.solid}
            />
          ) : undefined
        }
        {...rest}
      >
        {children}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: SPACE[5], gap: SPACE[4] },
});
