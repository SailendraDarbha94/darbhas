import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { Avatar } from '@/components/avatar';
import { GlassCard } from '@/components/glass-card';
import { markdownToPlain } from '@/components/markdown';
import { ThemedText } from '@/components/themed-text';
import { SkeletonLine, usePulse } from '@/components/work-card';
import { cardPaletteFor, FONTS, RADIUS, SPACE } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';
import { formatDate, GENRE_GLYPHS, GENRE_NOUNS, type FeedWork } from '@/lib/types';

/** "a poem", "an essay" — the article the genre noun takes. */
export function genrePhrase(noun: string): string {
  return `${/^[aeiou]/i.test(noun) ? 'an' : 'a'} ${noun}`;
}

/**
 * One new piece on Home: who wrote it, what it is, how it opens — in the
 * writer's glass with a wash of their gradient, so a feed of many voices
 * reads as many voices.
 */
export function FeedCard({
  item,
  onPress,
  style,
}: {
  item: FeedWork;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  // Their palette by day; its night variant when the app is dark, so the card doesn't glow.
  const { scheme } = useAppTheme();
  const palette = cardPaletteFor(item.tenant.theme, scheme);
  const [g0, g1] = palette.gradient;
  const glyph = GENRE_GLYPHS[item.type];
  const noun = GENRE_NOUNS[item.type];
  const date = item.publishedAt ? formatDate(item.publishedAt) : null;
  const excerpt = item.excerpt?.trim() || markdownToPlain(item.body, 160);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${item.title}, ${genrePhrase(noun)} by ${item.tenant.displayName}${date ? `, ${date}` : ''}`}
      accessibilityHint="Opens the work"
      style={({ pressed }) => [{ transform: [{ scale: pressed ? 0.97 : 1 }] }, style]}
    >
      <GlassCard palette={palette} style={styles.card}>
        <LinearGradient
          colors={[`${g0}b8`, `${g1}99`]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        <View style={[styles.highlight, { backgroundColor: palette.glass.highlight }]} />

        <View style={styles.byline}>
          <Avatar
            uri={item.tenant.avatarUrl}
            glyph={GENRE_GLYPHS[item.tenant.genre]}
            size={34}
            accent={palette.accent}
            border={palette.glass.border}
            background={palette.glass.solid}
          />
          <ThemedText color={palette.muted} style={styles.bylineText} numberOfLines={1}>
            {genrePhrase(noun)} by{' '}
            <ThemedText color={palette.text} style={[styles.bylineText, { fontFamily: FONTS.serifSemiBold }]}>
              {item.tenant.displayName}
            </ThemedText>
          </ThemedText>
        </View>

        <ThemedText lang={item.lang} type="title" color={palette.text} style={styles.title}>
          {item.title}
        </ThemedText>

        {excerpt ? (
          <ThemedText lang={item.lang} color={palette.muted} numberOfLines={2} style={styles.excerpt}>
            {excerpt}
          </ThemedText>
        ) : null}

        <View style={styles.foot}>
          {date ? (
            <ThemedText color={palette.muted} style={styles.date}>
              {date}
            </ThemedText>
          ) : (
            <View />
          )}
          <ThemedText color={palette.accent} style={styles.glyph} accessibilityElementsHidden importantForAccessibility="no">
            {glyph}
          </ThemedText>
        </View>
      </GlassCard>
    </Pressable>
  );
}

export function FeedCardSkeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const pulse = usePulse();
  return (
    <Animated.View style={[pulse, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <GlassCard style={styles.card}>
        <View style={styles.byline}>
          <SkeletonLine width={34} height={34} />
          <SkeletonLine width={0.5} height={12} />
        </View>
        <SkeletonLine width={0.75} height={22} style={{ marginTop: 4 }} />
        <SkeletonLine width={1} />
        <SkeletonLine width={0.6} />
        <SkeletonLine width={0.28} height={11} style={{ marginTop: 6 }} />
      </GlassCard>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { padding: SPACE[5], borderRadius: RADIUS.xl, gap: SPACE[3] },
  highlight: { position: 'absolute', top: 0, left: 0, right: 0, height: 1 },
  byline: { flexDirection: 'row', alignItems: 'center', gap: SPACE[3] },
  bylineText: { flex: 1, fontSize: 14, lineHeight: 20 },
  title: { fontSize: 23, lineHeight: 29 },
  excerpt: { fontSize: 15, lineHeight: 23 },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  date: { fontSize: 13, lineHeight: 18 },
  glyph: { fontSize: 18, lineHeight: 22, opacity: 0.8 },
});
