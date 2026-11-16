import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { FONTS } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';
import { FLEURON } from '@/lib/types';

/** "Darbha" with the fleuron — the site's signature, carried over. */
export function Wordmark({ size = 28, color, accent }: { size?: number; color?: string; accent?: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.row} accessible accessibilityRole="header" accessibilityLabel="Darbha">
      <ThemedText
        color={accent ?? colors.accent}
        style={{ fontSize: size * 0.6, lineHeight: size, opacity: 0.7 }}
        accessibilityElementsHidden
        importantForAccessibility="no"
      >
        {FLEURON}
      </ThemedText>
      <ThemedText
        color={color}
        style={{ fontFamily: FONTS.serifSemiBold, fontSize: size, lineHeight: size * 1.15, letterSpacing: -0.5 }}
      >
        Darbha
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
