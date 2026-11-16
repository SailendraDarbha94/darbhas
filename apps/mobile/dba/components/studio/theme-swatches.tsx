import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { SPACE, WRITER_PALETTES } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';
import { THEME_PRESETS, type ThemePreset } from '@/lib/types';

const PRESET_LABELS: Record<ThemePreset, string> = {
  ivory: 'Ivory',
  ink: 'Ink',
  sage: 'Sage',
  sand: 'Sand',
  plum: 'Plum',
};

/**
 * The five website presets as gradient circles — the same swatches the admin
 * sees on the web. Radio semantics: one is always selected. `busy` marks the
 * preset currently being saved (the Sites screen patches on tap).
 */
export function ThemeSwatches({
  value,
  onChange,
  disabled = false,
  busy,
  size = 32,
  showLabels = false,
}: {
  value: ThemePreset;
  onChange: (preset: ThemePreset) => void;
  disabled?: boolean;
  /** Preset mid-save; shows a spinner in that circle. */
  busy?: ThemePreset | null;
  size?: number;
  /** Print the preset name under each circle. */
  showLabels?: boolean;
}) {
  const { colors } = useAppTheme();
  // The ring sits outside the circle so the gradient stays legible.
  const ring = size + 8;

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Site theme" style={styles.row}>
      {THEME_PRESETS.map((preset) => {
        const palette = WRITER_PALETTES[preset];
        const selected = preset === value;
        const saving = busy === preset;
        return (
          <Pressable
            key={preset}
            onPress={() => {
              if (selected) return;
              void Haptics.selectionAsync();
              onChange(preset);
            }}
            disabled={disabled || saving}
            accessibilityRole="radio"
            accessibilityLabel={`${PRESET_LABELS[preset]} theme`}
            accessibilityState={{ checked: selected, disabled: disabled || saving, busy: saving }}
            hitSlop={4}
            style={({ pressed }) => [
              styles.hit,
              { opacity: disabled && !selected ? 0.45 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] },
            ]}
          >
            <View
              style={[
                styles.ring,
                {
                  width: ring,
                  height: ring,
                  borderRadius: ring / 2,
                  borderColor: selected ? colors.text : 'transparent',
                },
              ]}
            >
              <LinearGradient
                colors={[palette.gradient[0], palette.gradient[1]]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[
                  styles.circle,
                  { width: size, height: size, borderRadius: size / 2, borderColor: colors.border },
                ]}
              >
                {saving ? <ActivityIndicator size="small" color={palette.text} /> : null}
              </LinearGradient>
            </View>
            {showLabels ? (
              <ThemedText
                type="muted"
                style={[styles.label, selected && { color: colors.text }]}
                numberOfLines={1}
              >
                {PRESET_LABELS[preset]}
              </ThemedText>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACE[2], flexWrap: 'wrap' },
  // 44pt touch target regardless of the circle's visual size.
  hit: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', gap: 4 },
  ring: { borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  circle: { borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 12, lineHeight: 16 },
});
