import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ACCENT_NAMES, ACCENTS, SPACE } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';
import type { AccentName } from '@/lib/prefs';

/**
 * The app's three accents as gradient circles with their names. Picking one
 * re-tints the whole app at once — ground, headers, controls. Each circle
 * blends the accent's light and dark values so it reads the same in both schemes.
 */
export function AccentSwatches({
  value,
  onChange,
  size = 36,
}: {
  value: AccentName;
  onChange: (accent: AccentName) => void;
  size?: number;
}) {
  const { colors } = useAppTheme();
  const ring = size + 8;

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="App accent" style={styles.row}>
      {ACCENT_NAMES.map((name) => {
        const spec = ACCENTS[name];
        const selected = name === value;
        return (
          <Pressable
            key={name}
            onPress={() => {
              if (selected) return;
              void Haptics.selectionAsync();
              onChange(name);
            }}
            accessibilityRole="radio"
            accessibilityLabel={`${spec.label} accent`}
            accessibilityState={{ checked: selected }}
            style={({ pressed }) => [styles.hit, { transform: [{ scale: pressed ? 0.94 : 1 }] }]}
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
                colors={[spec.light, spec.dark]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.circle, { width: size, height: size, borderRadius: size / 2, borderColor: colors.border }]}
              />
            </View>
            <ThemedText
              type="muted"
              style={[styles.label, selected && { color: colors.text }]}
            >
              {spec.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACE[3] },
  hit: { minWidth: 56, minHeight: 44, alignItems: 'center', justifyContent: 'center', gap: 4 },
  ring: { borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  circle: { borderWidth: StyleSheet.hairlineWidth },
  label: { fontSize: 12, lineHeight: 16 },
});
