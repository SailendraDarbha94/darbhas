import { StyleSheet, View } from 'react-native';

import { GlassButton } from '@/components/glass-button';
import { GlassCard } from '@/components/glass-card';
import { ThemedText } from '@/components/themed-text';
import { FLEURON } from '@/lib/types';
import { SPACE, type WriterPalette } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';

/**
 * Empty, error and offline states share one shape: a glyph, a sentence that
 * says what's going on, and (where it helps) one thing to do about it.
 * On a writer's page, pass their palette so the state wears their colours.
 */
export function EmptyState({
  glyph = FLEURON,
  title,
  body,
  actionLabel,
  onAction,
  busy,
  palette,
}: {
  glyph?: string;
  title: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
  busy?: boolean;
  palette?: WriterPalette;
}) {
  const { colors } = useAppTheme();
  return (
    <GlassCard palette={palette} padded style={styles.card}>
      <ThemedText
        color={palette?.accent ?? colors.accent}
        style={styles.glyph}
        accessibilityElementsHidden
        importantForAccessibility="no"
      >
        {glyph}
      </ThemedText>
      <ThemedText type="subtitle" color={palette?.text} style={styles.center}>
        {title}
      </ThemedText>
      {body ? (
        <ThemedText type="muted" color={palette?.muted} style={styles.center}>
          {body}
        </ThemedText>
      ) : null}
      {actionLabel && onAction ? (
        <View style={styles.action}>
          <GlassButton
            label={actionLabel}
            onPress={onAction}
            variant="secondary"
            small
            loading={busy}
            palette={palette}
          />
        </View>
      ) : null}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', gap: SPACE[2], paddingVertical: SPACE[8] },
  glyph: { fontSize: 28, lineHeight: 34, opacity: 0.7 },
  center: { textAlign: 'center' },
  action: { marginTop: SPACE[2] },
});
