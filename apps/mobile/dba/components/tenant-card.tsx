import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { Avatar } from '@/components/avatar';
import { GlassCard } from '@/components/glass-card';
import { ThemedText } from '@/components/themed-text';
import { SkeletonLine, usePulse } from '@/components/work-card';
import { cardPaletteFor, FONTS, RADIUS, SPACE } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';
import { SITE_DOMAIN } from '@/lib/api';
import { GENRE_GLYPHS, GENRE_LABELS, type Tenant } from '@/lib/types';

export type TenantCardTenant = Pick<Tenant, 'slug' | 'displayName' | 'tagline' | 'genre' | 'avatarUrl' | 'theme'>;

/**
 * A writer in the gallery: their glass, washed with their own gradient so
 * every Darbha stays visually distinct, with an oversized genre glyph as a
 * watermark — the web TenantCard, adapted.
 */
export function TenantCard({
  tenant,
  onPress,
  style,
}: {
  tenant: TenantCardTenant;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  // Their palette by day; its night variant when the app is dark, so the card doesn't glow.
  const { scheme } = useAppTheme();
  const palette = cardPaletteFor(tenant.theme, scheme);
  const glyph = GENRE_GLYPHS[tenant.genre];
  const [g0, g1] = palette.gradient;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${tenant.displayName}, ${GENRE_LABELS[tenant.genre].toLowerCase()}`}
      accessibilityHint="Opens their page"
      style={({ pressed }) => [{ transform: [{ scale: pressed ? 0.97 : 1 }] }, style]}
    >
      <GlassCard palette={palette} style={styles.card}>
        <LinearGradient
          colors={[`${g0}e0`, `${g1}cc`]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        <View style={[styles.highlight, { backgroundColor: palette.glass.highlight }]} />
        <ThemedText
          accessibilityElementsHidden
          importantForAccessibility="no"
          color={palette.accent}
          style={[styles.watermark, { opacity: palette.dark ? 0.14 : 0.1 }]}
        >
          {glyph}
        </ThemedText>

        <View style={styles.head}>
          <Avatar uri={tenant.avatarUrl} glyph={glyph} size={52} accent={palette.accent} border={palette.glass.border} background={palette.glass.solid} />
          <View style={styles.names}>
            <ThemedText type="title" color={palette.text} style={styles.name} numberOfLines={2}>
              {tenant.displayName}
            </ThemedText>
            <ThemedText type="label" color={palette.accent}>
              {GENRE_LABELS[tenant.genre]}
            </ThemedText>
          </View>
        </View>

        {tenant.tagline ? (
          <ThemedText color={palette.muted} style={styles.tagline} numberOfLines={3}>
            “{tenant.tagline}”
          </ThemedText>
        ) : null}

        <ThemedText color={palette.muted} style={styles.url}>
          {tenant.slug}.{SITE_DOMAIN} <ThemedText color={palette.accent} style={styles.url}>→</ThemedText>
        </ThemedText>
      </GlassCard>
    </Pressable>
  );
}

export function TenantCardSkeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const pulse = usePulse();
  return (
    <Animated.View style={[pulse, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <GlassCard style={styles.card}>
        <View style={styles.head}>
          <SkeletonLine width={52} height={52} />
          <View style={[styles.names, { gap: 8 }]}>
            <SkeletonLine width={0.7} height={20} />
            <SkeletonLine width={0.35} height={10} />
          </View>
        </View>
        <SkeletonLine width={0.9} />
        <SkeletonLine width={0.4} height={12} />
      </GlassCard>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { padding: SPACE[6], borderRadius: RADIUS.xl, minHeight: 196, justifyContent: 'space-between', gap: SPACE[4] },
  highlight: { position: 'absolute', top: 0, left: 0, right: 0, height: 1 },
  watermark: {
    position: 'absolute',
    right: -6,
    bottom: -34,
    fontSize: 124,
    lineHeight: 130,
    fontFamily: FONTS.serif,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: SPACE[3] },
  names: { flex: 1, gap: 2 },
  name: { fontSize: 22, lineHeight: 27 },
  tagline: { fontFamily: FONTS.serifItalic, fontSize: 16, lineHeight: 24 },
  url: { fontSize: 14, lineHeight: 20 },
});
