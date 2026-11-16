import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useAppTheme } from '@/hooks/use-app-theme';

/** Round photo with a glass hairline; falls back to a typographic glyph. */
export function Avatar({
  uri,
  glyph,
  size = 52,
  accent,
  border,
  background,
}: {
  uri?: string | null;
  glyph: string;
  size?: number;
  accent?: string;
  border?: string;
  /** Fill behind the glyph fallback — pass a writer's glass.solid on their pages. */
  background?: string;
}) {
  const { colors, glass } = useAppTheme();
  const ring = border ?? glass.border;
  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={{ width: size, height: size, borderRadius: size / 2, borderWidth: StyleSheet.hairlineWidth, borderColor: ring }}
        contentFit="cover"
        transition={200}
        accessibilityIgnoresInvertColors
      />
    );
  }
  return (
    <View
      style={[
        styles.fallback,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: background ?? glass.solid, borderColor: ring },
      ]}
    >
      <ThemedText color={accent ?? colors.accent} style={{ fontSize: size * 0.42, lineHeight: size * 0.5 }}>
        {glyph}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: { alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
});
