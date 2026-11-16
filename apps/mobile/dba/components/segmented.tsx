import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FONTS, RADIUS } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

/** A glass pill of mutually exclusive choices — "This week / This month", "System / Light / Dark". */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
}) {
  const { colors, glass } = useAppTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={[styles.track, { backgroundColor: glass.solid, borderColor: glass.border }]}
    >
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            // VoiceOver doesn't announce the group's label; carry it on each option.
            accessibilityHint={accessibilityLabel}
            // The track's own padding, so the 38pt pill is a 44pt target.
            hitSlop={{ top: 3, bottom: 3 }}
            style={({ pressed }) => [
              styles.segment,
              selected && { backgroundColor: colors.accent },
              pressed && !selected && { backgroundColor: colors.accentSoft },
            ]}
          >
            <Text
              style={[
                styles.label,
                { color: selected ? colors.onAccent : colors.text },
                selected && { fontFamily: FONTS.serifSemiBold },
              ]}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: RADIUS.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignSelf: 'flex-start',
  },
  segment: {
    minHeight: 38,
    paddingHorizontal: 16,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontFamily: FONTS.serif, fontSize: 14, lineHeight: 18 },
});
