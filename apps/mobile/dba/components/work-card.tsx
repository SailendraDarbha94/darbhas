import { Image } from 'expo-image';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { GlassCard } from '@/components/glass-card';
import { SkeletonLine, usePulse } from '@/components/skeleton';
import { TagPill } from '@/components/tag-pill';
import { ThemedText } from '@/components/themed-text';
import { FONTS, RADIUS, SPACE, type WriterPalette } from '@/constants/theme';
import { formatDate, type Work } from '@/lib/types';

export type WorkCardWork = Pick<Work, 'id' | 'title' | 'excerpt' | 'coverUrl' | 'publishedAt' | 'tags' | 'lang'>;

/** One work in a writer's list, in their glass — the web WorkCard, adapted. */
export function WorkCard({
  work,
  palette,
  onPress,
  style,
}: {
  work: WorkCardWork;
  palette: WriterPalette;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const date = work.publishedAt ? formatDate(work.publishedAt) : null;
  const lang = work.lang;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={date ? `${work.title}, ${date}` : work.title}
      accessibilityHint="Opens the work"
      style={({ pressed }) => [{ transform: [{ scale: pressed ? 0.97 : 1 }] }, style]}
    >
      <GlassCard palette={palette} style={styles.card}>
        {work.coverUrl ? (
          <Image
            source={{ uri: work.coverUrl }}
            style={[styles.cover, { borderColor: palette.glass.border }]}
            contentFit="cover"
            transition={200}
            accessibilityIgnoresInvertColors
          />
        ) : null}
        <ThemedText lang={lang} type="title" color={palette.text} style={styles.title}>
          {work.title}
        </ThemedText>
        {work.excerpt ? (
          <ThemedText lang={lang} color={palette.muted} numberOfLines={3} style={styles.excerpt}>
            {work.excerpt}
          </ThemedText>
        ) : null}
        {date || work.tags.length ? (
          <View style={styles.meta}>
            {date ? (
              <ThemedText color={palette.muted} style={styles.date}>
                {date}
              </ThemedText>
            ) : null}
            {work.tags.map((tag) => (
              <TagPill key={tag} label={tag} accent={palette.accent} />
            ))}
          </View>
        ) : null}
      </GlassCard>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* Skeletons — faint stand-ins that pulse while a list loads.          */
/* ------------------------------------------------------------------ */


export function WorkCardSkeleton({ palette, style }: { palette?: WriterPalette; style?: StyleProp<ViewStyle> }) {
  const pulse = usePulse();
  return (
    <Animated.View style={[pulse, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <GlassCard palette={palette} style={[styles.card, { gap: SPACE[3] }]}>
        <SkeletonLine width={0.62} height={20} tone={palette?.text} />
        <SkeletonLine width={1} tone={palette?.text} />
        <SkeletonLine width={0.86} tone={palette?.text} />
        <SkeletonLine width={0.3} height={12} tone={palette?.text} style={{ marginTop: 4 }} />
      </GlassCard>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { padding: SPACE[5], borderRadius: RADIUS.lg },
  cover: {
    width: '100%',
    height: 180,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: SPACE[4],
  },
  title: { fontSize: 21, lineHeight: 27 },
  excerpt: { marginTop: 6, fontSize: 15, lineHeight: 23 },
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: SPACE[2], marginTop: SPACE[3] },
  date: { fontSize: 13, lineHeight: 18, fontFamily: FONTS.serif },
});

export { SkeletonLine, usePulse };
