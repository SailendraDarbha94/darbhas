import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { FONTS, SPACE } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';

export type GlassHeaderProps = {
  title: string;
  subtitle?: string;
  /** Small uppercase line above the title. */
  eyebrow?: string;
  onBack?: () => void;
  /** Override the accent gradient, e.g. a writer's palette. */
  gradient?: readonly [string, string, string];
  titleStyle?: StyleProp<TextStyle>;
  titleNumberOfLines?: number;
  /** Text language: Telugu titles switch to the Telugu face. */
  lang?: string;
  /** Rendered at the right edge of the title row. */
  right?: React.ReactNode;
  /** Space above the content; defaults to the status-bar inset. Modal sheets on iOS need less. */
  insetTop?: number;
};

/** Full-bleed gradient header with a specular bottom edge; doubles as a detail header with `onBack`. */
export function GlassHeader({
  title,
  subtitle,
  eyebrow,
  onBack,
  gradient,
  titleStyle,
  titleNumberOfLines = 1,
  lang,
  right,
  insetTop,
}: GlassHeaderProps) {
  const { glass } = useAppTheme();
  const insets = useSafeAreaInsets();

  return (
    <LinearGradient
      colors={gradient ?? glass.headerGradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.header, { paddingTop: (insetTop ?? insets.top) + SPACE[3] }]}
    >
      {onBack ? (
        <Pressable
          onPress={onBack}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={({ pressed }) => [styles.backHit, { opacity: pressed ? 0.6 : 1 }]}
        >
          <ThemedText style={styles.back}>← Back</ThemedText>
        </Pressable>
      ) : null}
      {eyebrow ? <ThemedText style={styles.eyebrow}>{eyebrow}</ThemedText> : null}
      <View style={styles.titleRow}>
        <ThemedText
          type="display"
          lang={lang}
          style={[styles.title, titleStyle]}
          numberOfLines={titleNumberOfLines}
          accessibilityRole="header"
        >
          {title}
        </ThemedText>
        {right}
      </View>
      {subtitle ? <ThemedText style={styles.subtitle}>{subtitle}</ThemedText> : null}
      <View style={[styles.specular, { backgroundColor: glass.highlight }]} />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingBottom: SPACE[5],
    paddingHorizontal: SPACE[5],
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  backHit: { alignSelf: 'flex-start', marginBottom: SPACE[3] },
  back: { color: '#fff', fontSize: 16, fontFamily: FONTS.serifSemiBold },
  eyebrow: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 11,
    letterSpacing: 2,
    textTransform: 'uppercase',
    fontFamily: FONTS.serifSemiBold,
    marginBottom: 6,
  },
  titleRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: SPACE[3] },
  title: { color: '#fff', fontSize: 26, lineHeight: 32, flexShrink: 1 },
  subtitle: { color: 'rgba(255,255,255,0.85)', fontSize: 14, marginTop: 4 },
  specular: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 1 },
});
