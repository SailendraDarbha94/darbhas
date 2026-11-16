import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { SPACE } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';

/** "The Darbhas, so far" style heading: serif title, hairline fading to the right. */
export function SectionHeading({
  title,
  glyph,
  color,
  accent,
  right,
}: {
  title: string;
  /** Typographic glyph before the title (see GENRE_GLYPHS). */
  glyph?: string;
  color?: string;
  accent?: string;
  right?: React.ReactNode;
}) {
  const { colors } = useAppTheme();
  const tone = accent ?? colors.accent;
  return (
    <View style={styles.row}>
      {glyph ? <ThemedText color={tone} style={styles.glyph}>{glyph}</ThemedText> : null}
      <ThemedText type="title" color={color} accessibilityRole="header">
        {title}
      </ThemedText>
      <View style={[styles.rule, { backgroundColor: tone, opacity: 0.25 }]} />
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACE[3], marginTop: SPACE[2] },
  glyph: { fontSize: 18, lineHeight: 24 },
  rule: { flex: 1, height: StyleSheet.hairlineWidth * 2 },
});
