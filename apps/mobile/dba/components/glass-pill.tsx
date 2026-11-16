import { Pressable, StyleSheet } from 'react-native';

import { GlassCard } from '@/components/glass-card';
import { ThemedText } from '@/components/themed-text';
import { FONTS, RADIUS, SPACE, type WriterPalette } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';

/**
 * A small floating glass control — "← Back", "Open on the web ↗︎" — that sits
 * over a page's ground. In a writer's palette when given one.
 */
export function GlassPill({
  label,
  onPress,
  palette,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  palette?: WriterPalette;
  accessibilityLabel?: string;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      hitSlop={6}
      style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.97 : 1 }], opacity: pressed ? 0.85 : 1 })}
    >
      <GlassCard palette={palette} style={styles.pill}>
        <ThemedText color={palette?.accent ?? colors.accent} style={styles.text}>
          {label}
        </ThemedText>
      </GlassCard>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    minHeight: 44,
    paddingHorizontal: SPACE[4],
    borderRadius: RADIUS.pill,
    justifyContent: 'center',
  },
  text: { fontFamily: FONTS.serifSemiBold, fontSize: 14, lineHeight: 18 },
});
