import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';

import { FONTS } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';
import { FLEURON } from '@/lib/types';

/**
 * The site's signature ornament: three fleurons, letter-spaced, in the accent
 * at 55% — the row that separates a hero from what follows, exactly as on
 * the web. Decorative, hidden from screen readers.
 */
export function Fleurons({
  accent,
  size = 17,
  style,
}: {
  accent?: string;
  size?: number;
  style?: StyleProp<TextStyle>;
}) {
  const { colors } = useAppTheme();
  return (
    <Text
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={[
        styles.row,
        { color: accent ?? colors.accent, fontSize: size, lineHeight: Math.round(size * 1.4), letterSpacing: size * 0.75 },
        style,
      ]}
    >
      {FLEURON} {FLEURON} {FLEURON}
    </Text>
  );
}

/** One fleuron — under a work's date, before its body. */
export function Fleuron({
  accent,
  size = 16,
  opacity = 0.5,
  style,
}: {
  accent?: string;
  size?: number;
  opacity?: number;
  style?: StyleProp<TextStyle>;
}) {
  const { colors } = useAppTheme();
  return (
    <Text
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={[{ color: accent ?? colors.accent, fontSize: size, lineHeight: Math.round(size * 1.4), opacity, fontFamily: FONTS.serif }, style]}
    >
      {FLEURON}
    </Text>
  );
}

const styles = StyleSheet.create({
  row: { textAlign: 'center', opacity: 0.55, fontFamily: FONTS.serif },
});
