import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { FONTS, RADIUS, SPACE, type WriterPalette } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';

export type GlassButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  /** Fill the row. */
  block?: boolean;
  small?: boolean;
  /** Override the accent, e.g. a writer's palette colour. */
  accent?: string;
  /** Render in a writer's palette (glass, text, border); `accent` still overrides the tone. */
  palette?: WriterPalette;
  style?: ViewStyle;
  accessibilityLabel?: string;
};

/** The one button. 44pt minimum, pressed/disabled/loading states built in. */
export function GlassButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  block = false,
  small = false,
  accent,
  palette,
  style,
  accessibilityLabel,
}: GlassButtonProps) {
  const { colors, glass } = useAppTheme();
  const tone = accent ?? palette?.accent ?? colors.accent;
  const inactive = disabled || loading;
  // The pressed wash follows the tone, so a writer's button never flashes the reader's accent.
  const wash = accent || palette ? `${tone}1f` : colors.accentSoft;

  const fill =
    variant === 'primary'
      ? tone
      : variant === 'danger'
        ? 'transparent'
        : variant === 'secondary'
          ? (palette?.glass.solid ?? glass.solid)
          : 'transparent';
  const border =
    variant === 'danger'
      ? colors.danger
      : variant === 'secondary'
        ? (palette?.glass.border ?? colors.border)
        : 'transparent';
  const textColor =
    variant === 'primary'
      ? colors.onAccent
      : variant === 'danger'
        ? colors.danger
        : variant === 'ghost'
          ? tone
          : (palette?.text ?? colors.text);

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        small && styles.small,
        block && styles.block,
        {
          backgroundColor: fill,
          borderColor: border,
          opacity: inactive ? 0.55 : 1,
          transform: [{ scale: pressed && !inactive ? 0.97 : 1 }],
        },
        pressed && !inactive && variant !== 'primary' && { backgroundColor: wash },
        style,
      ]}
    >
      <View style={styles.row}>
        {loading ? <ActivityIndicator size="small" color={textColor} /> : null}
        <Text style={[styles.label, small && styles.labelSmall, { color: textColor }]}>{label}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    paddingHorizontal: SPACE[5],
    paddingVertical: SPACE[3],
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  small: { minHeight: 44, paddingHorizontal: SPACE[4], paddingVertical: SPACE[2] },
  block: { alignSelf: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACE[2] },
  label: { fontFamily: FONTS.serifSemiBold, fontSize: 16, lineHeight: 22 },
  labelSmall: { fontSize: 14, lineHeight: 20 },
});
