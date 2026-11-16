import { StyleSheet, Text, View } from 'react-native';

import { FONTS, RADIUS } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';

/** Small accent-tinted chip for tags and genre labels. */
export function TagPill({ label, accent, solid }: { label: string; accent?: string; solid?: boolean }) {
  const { colors } = useAppTheme();
  const tone = accent ?? colors.accent;
  return (
    <View
      style={[
        styles.pill,
        { backgroundColor: solid ? tone : `${tone}1a`, borderColor: `${tone}33` },
      ]}
    >
      <Text style={[styles.text, { color: solid ? colors.onAccent : tone }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignSelf: 'flex-start',
  },
  text: { fontFamily: FONTS.serifSemiBold, fontSize: 12, lineHeight: 16 },
});
