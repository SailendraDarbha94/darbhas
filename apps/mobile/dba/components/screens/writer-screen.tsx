import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Linking, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/empty-state';
import { Fleurons } from '@/components/fleurons';
import { GlassCard } from '@/components/glass-card';
import { GlassPill } from '@/components/glass-pill';
import { HideWriterLink } from '@/components/hide-writer-link';
import { ScreenScroll } from '@/components/screen';
import { SectionHeading } from '@/components/section-heading';
import { TenantLife } from '@/components/tenant-life';
import { ThemedText } from '@/components/themed-text';
import { SkeletonLine, WorkCard, WorkCardSkeleton } from '@/components/work-card';
import { FONTS, MOTION, paletteFor, SPACE } from '@/constants/theme';
import { peekTenant, useTenant } from '@/hooks/use-public-data';
import { useBrowseWriters } from '@/hooks/use-browse-writers';
import { ApiError, isOffline, SITE_DOMAIN, tenantUrl } from '@/lib/api';
import { readerRoutes, type ReaderTab } from '@/lib/reader-routes';
import { FLEURON, GENRE_GLYPHS, GENRE_LABELS, WORK_TYPES } from '@/lib/types';

const PILL_HEIGHT = 44;

/** Line breaks typed into the web form read as paragraph breaks on the web, so flow them here too. */
function collapse(text: string): string {
  return text.replace(/\s*\n+\s*/g, ' ').trim();
}

/**
 * A writer's page: hero, Life, then their works grouped by kind — in their own
 * palette. Mounted by both the Home and Writers tabs; `tab` keeps its links in
 * whichever one it was opened from.
 */
export function WriterScreen({ tab }: { tab: ReaderTab }) {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const focused = useIsFocused();
  const routes = readerRoutes(tab);
  const browseWriters = useBrowseWriters();

  const tenant = useTenant(slug);
  // Whatever we already know about this writer paints their ground before the page lands.
  const known = tenant.data ?? (slug ? peekTenant(slug) : null);
  const palette = paletteFor(known?.theme);

  const goBack = () => (router.canGoBack() ? router.back() : router.navigate(routes.root));
  // Once a writer is hidden, leave their page for the tab's first screen, where they're now gone.
  const toTabRoot = () => (router.canDismiss() ? router.dismissAll() : router.navigate(routes.root));
  const openWork = (id: string) => router.push(routes.work(slug, id));

  const topBar = (
    <>
      {/* Scrolled text dissolves into the writer's ground before it reaches the pills. */}
      <LinearGradient
        pointerEvents="none"
        colors={[palette.ground[0], `${palette.ground[0]}00`]}
        style={[styles.topFade, { height: insets.top + 76 }]}
      />
      <View pointerEvents="box-none" style={[styles.topBar, { top: insets.top + SPACE[2] }]}>
        <GlassPill label="← Back" onPress={goBack} palette={palette} accessibilityLabel="Back" />
        {slug ? (
          <GlassPill
            label="Open on the web ↗︎"
            onPress={() => void Linking.openURL(tenantUrl(slug))}
            palette={palette}
            accessibilityLabel={`Open ${slug}.${SITE_DOMAIN} in the browser`}
          />
        ) : null}
      </View>
    </>
  );

  let content: React.ReactNode;
  if (tenant.loading) {
    content = (
      <View style={styles.hero} accessibilityLabel="Loading the writer's page" accessibilityRole="progressbar">
        <SkeletonLine width={92} height={92} tone={palette.text} />
        <SkeletonLine width={0.3} height={10} tone={palette.text} style={{ marginTop: SPACE[3] }} />
        <SkeletonLine width={0.7} height={30} tone={palette.text} />
        <SkeletonLine width={0.5} height={16} tone={palette.text} />
        <View style={[styles.works, { marginTop: SPACE[8], alignSelf: 'stretch' }]}>
          <WorkCardSkeleton palette={palette} />
          <WorkCardSkeleton palette={palette} />
        </View>
      </View>
    );
  } else if (!tenant.data) {
    const notFound = tenant.error instanceof ApiError && tenant.error.status === 404;
    const offline = isOffline(tenant.error);
    content = (
      <View style={styles.stateWrap}>
        <EmptyState
          palette={palette}
          title={notFound ? `No writer at ${slug}.${SITE_DOMAIN}` : offline ? "Couldn't reach darbha.info" : "This page didn't load"}
          body={
            notFound
              ? 'Check the address, or meet the family’s writers instead.'
              : offline
                ? 'Check your connection and try again.'
                : tenant.error instanceof ApiError
                  ? tenant.error.message
                  : 'Something went wrong on our side. Try again in a moment.'
          }
          actionLabel={notFound ? 'Browse the writers' : 'Try again'}
          onAction={notFound ? browseWriters : () => void tenant.refresh()}
          busy={tenant.refreshing}
        />
      </View>
    );
  } else {
    const t = tenant.data;
    const profile = t.profile;
    const rolesLine = profile?.roles?.length ? profile.roles.join(' • ') : GENRE_LABELS[t.genre];
    const groups = WORK_TYPES.map((type) => ({ type, works: t.works.filter((w) => w.type === type) })).filter(
      (g) => g.works.length > 0,
    );

    content = (
      <Animated.View entering={reduced ? undefined : FadeInUp.duration(MOTION.slow)} style={styles.page}>
        <View style={styles.hero}>
          {t.avatarUrl ? (
            <Image
              source={{ uri: t.avatarUrl }}
              style={[styles.avatar, { borderColor: palette.glass.border }]}
              contentFit="cover"
              transition={200}
              accessibilityLabel={t.displayName}
              accessibilityIgnoresInvertColors
            />
          ) : (
            <GlassCard palette={palette} style={styles.glyphCircle}>
              <ThemedText color={palette.accent} style={styles.glyph} accessibilityElementsHidden importantForAccessibility="no">
                {GENRE_GLYPHS[t.genre]}
              </ThemedText>
            </GlassCard>
          )}
          <ThemedText type="label" color={palette.accent} style={styles.roles}>
            {rolesLine}
          </ThemedText>
          <ThemedText type="display" color={palette.text} style={styles.name} accessibilityRole="header">
            {t.displayName}
          </ThemedText>
          {t.tagline ? (
            <ThemedText color={palette.muted} style={styles.tagline}>
              {collapse(t.tagline)}
            </ThemedText>
          ) : null}
          {t.bio ? (
            <ThemedText color={palette.muted} style={styles.bio}>
              {collapse(t.bio)}
            </ThemedText>
          ) : null}
          <Fleurons accent={palette.accent} style={styles.fleurons} />
        </View>

        {profile ? <TenantLife profile={profile} palette={palette} /> : null}

        {t.works.length === 0 ? (
          <ThemedText color={palette.muted} style={styles.nothing}>
            Nothing published yet — come back soon.
          </ThemedText>
        ) : (
          groups.map((group) => (
            <View key={group.type} style={styles.works}>
              {groups.length > 1 ? (
                <SectionHeading
                  title={GENRE_LABELS[group.type]}
                  glyph={GENRE_GLYPHS[group.type]}
                  color={palette.text}
                  accent={palette.accent}
                />
              ) : null}
              {group.works.map((work) => (
                <WorkCard key={work.id} work={work} palette={palette} onPress={() => openWork(work.id)} />
              ))}
            </View>
          ))
        )}

        <View>
          <ThemedText color={palette.muted} style={styles.footer}>
            Part of the Darbha family{' '}
            <ThemedText color={palette.accent} style={styles.footer} accessibilityElementsHidden importantForAccessibility="no">
              {FLEURON}
            </ThemedText>
          </ThemedText>
          <HideWriterLink slug={t.slug} name={t.displayName} palette={palette} onHidden={toTabRoot} />
        </View>
      </Animated.View>
    );
  }

  return (
    <>
      {/* A writer's page wears their palette; the status bar must contrast with *their* ground.
          Only while it's in front: tabs keep this page mounted behind the others, and the
          most recently mounted StatusBar wins, so an unfocused one would leak into Settings. */}
      {focused ? <StatusBar style={palette.dark ? 'light' : 'dark'} /> : null}
      <ScreenScroll
        ground={palette.ground}
        tint={palette.accent}
        refreshBackground={palette.glass.solid}
        header={topBar}
        refreshing={tenant.refreshing}
        onRefresh={tenant.data ? () => void tenant.refresh() : undefined}
        contentContainerStyle={{ paddingTop: insets.top + SPACE[2] + PILL_HEIGHT + SPACE[5] }}
      >
        {content}
      </ScreenScroll>
    </>
  );
}

const styles = StyleSheet.create({
  topFade: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 9 },
  topBar: {
    position: 'absolute',
    left: SPACE[4],
    right: SPACE[4],
    zIndex: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACE[3],
  },
  page: { gap: SPACE[8] },
  hero: { alignItems: 'center', gap: SPACE[2], paddingTop: SPACE[4] },
  avatar: { width: 92, height: 92, borderRadius: 46, borderWidth: StyleSheet.hairlineWidth },
  glyphCircle: { width: 92, height: 92, borderRadius: 46, alignItems: 'center', justifyContent: 'center' },
  glyph: { fontSize: 38, lineHeight: 46 },
  roles: { marginTop: SPACE[4], letterSpacing: 2.4, textAlign: 'center' },
  name: { fontSize: 34, lineHeight: 40, textAlign: 'center' },
  tagline: { fontFamily: FONTS.serifItalic, fontSize: 18, lineHeight: 26, textAlign: 'center' },
  bio: { fontSize: 16, lineHeight: 27, textAlign: 'center', marginTop: SPACE[3], maxWidth: 560 },
  fleurons: { marginTop: SPACE[5] },
  works: { gap: SPACE[4] },
  nothing: { textAlign: 'center', paddingVertical: SPACE[8], fontSize: 16, lineHeight: 24 },
  footer: { textAlign: 'center', fontSize: 14, lineHeight: 20, paddingVertical: SPACE[4] },
  stateWrap: { paddingTop: SPACE[8] },
});
