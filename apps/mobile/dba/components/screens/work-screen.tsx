import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Linking, Platform, Pressable, Share, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { ClapButton } from '@/components/clap-button';
import { EmptyState } from '@/components/empty-state';
import { genrePhrase } from '@/components/feed-card';
import { Fleuron } from '@/components/fleurons';
import { GlassButton } from '@/components/glass-button';
import { GlassCard } from '@/components/glass-card';
import { GlassPill } from '@/components/glass-pill';
import { HideWriterLink } from '@/components/hide-writer-link';
import { Markdown } from '@/components/markdown';
import { ScreenScroll } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { SkeletonLine } from '@/components/work-card';
import { FONTS, MOTION, paletteFor, RADIUS, SPACE, type WriterPalette } from '@/constants/theme';
import { peekTenant, peekWork, useTenant } from '@/hooks/use-public-data';
import { useBrowseWriters } from '@/hooks/use-browse-writers';
import { ApiError, CONTACT_EMAIL, isOffline, SITE_DOMAIN, workUrl } from '@/lib/api';
import { readerRoutes, type ReaderTab } from '@/lib/reader-routes';
import { formatDate, GENRE_GLYPHS, GENRE_LABELS, GENRE_NOUNS, type Work } from '@/lib/types';
import { useToast } from '@/src/ToastProvider';

const PILL_HEIGHT = 44;

/** One glass card in the bottom nav: a neighbouring work or the way home. */
function NavCard({
  eyebrow,
  title,
  lang,
  align,
  palette,
  onPress,
}: {
  eyebrow: string;
  title: string;
  lang?: string;
  align: 'left' | 'right';
  palette: WriterPalette;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${eyebrow.replace(/[←→]/g, '').trim()}: ${title}`}
      style={({ pressed }) => [styles.navCardHit, { transform: [{ scale: pressed ? 0.97 : 1 }] }]}
    >
      <GlassCard palette={palette} style={styles.navCard}>
        <ThemedText type="label" color={palette.accent} style={{ textAlign: align }}>
          {eyebrow}
        </ThemedText>
        <ThemedText lang={lang} color={palette.text} style={[styles.navTitle, { textAlign: align }]} numberOfLines={3}>
          {title}
        </ThemedText>
      </GlassCard>
    </Pressable>
  );
}

function Cover({ uri, border }: { uri: string; border: string }) {
  const [ratio, setRatio] = useState(16 / 10);
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <Image
      source={{ uri }}
      style={[styles.cover, { aspectRatio: ratio, borderColor: border }]}
      contentFit="cover"
      transition={250}
      onLoad={(e) => {
        const { width, height } = e.source;
        if (width > 0 && height > 0) setRatio(width / height);
      }}
      onError={() => setFailed(true)}
      accessibilityIgnoresInvertColors
    />
  );
}

/**
 * A single work, read in its writer's palette: title, date, fleuron, cover,
 * body, applause, neighbours. Mounted by both the Home and Writers tabs; `tab`
 * keeps its links in whichever one it was opened from.
 */
export function WorkScreen({ tab }: { tab: ReaderTab }) {
  const { slug, id } = useLocalSearchParams<{ slug: string; id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const focused = useIsFocused();
  const routes = readerRoutes(tab);
  const browseWriters = useBrowseWriters();
  const toast = useToast();

  const tenant = useTenant(slug);
  // A feed card tapped before the writer's page has loaded still opens instantly from the cache.
  const peeked = tenant.data ? null : slug && id ? peekWork(slug, id) : null;
  const writer = tenant.data ?? peeked?.tenant ?? (slug ? peekTenant(slug) : null);
  const work: Work | null = tenant.data ? (tenant.data.works.find((w) => w.id === id) ?? null) : (peeked?.work ?? null);
  const palette = paletteFor(writer?.theme);

  const goBack = () => (router.canGoBack() ? router.back() : router.navigate(routes.writer(slug)));
  // Once a writer is hidden, leave their work for the tab's first screen, where they're now gone.
  const toTabRoot = () => (router.canDismiss() ? router.dismissAll() : router.navigate(routes.root));
  const openWriter = () => router.push(routes.writer(slug));
  const openWork = (workId: string) => router.push(routes.work(slug, workId));
  const url = slug && id ? workUrl(slug, id) : null;

  const share = async () => {
    if (!work || !url) return;
    const title = work.title;
    const byline = writer ? ` — ${writer.displayName}` : '';
    try {
      await Share.share(
        Platform.OS === 'ios' ? { title, url, message: `${title}${byline}` } : { title, message: `${title}${byline}\n${url}` },
      );
    } catch {
      // The reader dismissed the sheet, or the platform has none; nothing to do.
    }
  };

  // A reader who finds something wrong with a piece writes to the family, with the work named.
  const report = async () => {
    if (!work || !url) return;
    const subject = encodeURIComponent(`Report: ${work.title}`);
    const body = encodeURIComponent(`About ${url}\n\n`);
    try {
      await Linking.openURL(`mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`);
    } catch {
      toast.error(`Couldn't open Mail on this phone. Write to ${CONTACT_EMAIL} and name the work.`);
    }
  };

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
        {url ? (
          <GlassPill
            label="Open on the web ↗︎"
            onPress={() => void Linking.openURL(url)}
            palette={palette}
            accessibilityLabel={`Open this work on ${slug}.${SITE_DOMAIN}`}
          />
        ) : null}
      </View>
    </>
  );

  let content: React.ReactNode;
  if (!work && tenant.loading) {
    content = (
      <View style={styles.article} accessibilityLabel="Loading the work" accessibilityRole="progressbar">
        <SkeletonLine width={0.4} height={12} tone={palette.text} />
        <SkeletonLine width={0.85} height={30} tone={palette.text} />
        <SkeletonLine width={0.6} height={30} tone={palette.text} />
        <SkeletonLine width={0.25} height={12} tone={palette.text} style={{ marginTop: SPACE[2] }} />
        <View style={{ gap: SPACE[3], marginTop: SPACE[6] }}>
          {[1, 0.92, 0.97, 0.6, 1, 0.88, 0.5].map((w, i) => (
            <SkeletonLine key={i} width={w} tone={palette.text} />
          ))}
        </View>
      </View>
    );
  } else if (!work && !tenant.data) {
    const notFound = tenant.error instanceof ApiError && tenant.error.status === 404;
    const offline = isOffline(tenant.error);
    content = (
      <View style={styles.stateWrap}>
        <EmptyState
          palette={palette}
          title={notFound ? `No writer at ${slug}.${SITE_DOMAIN}` : offline ? "Couldn't reach darbha.info" : "This work didn't load"}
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
  } else if (!work) {
    const name = tenant.data?.displayName ?? 'the writer';
    content = (
      <View style={styles.stateWrap}>
        <EmptyState
          palette={palette}
          glyph={GENRE_GLYPHS.other}
          title="This piece isn’t here"
          body={`It may have been taken down or moved. Everything ${name} has published is on their page.`}
          actionLabel={`Back to ${name}`}
          onAction={openWriter}
        />
      </View>
    );
  } else {
    const date = work.publishedAt ? formatDate(work.publishedAt) : null;
    const lang = work.lang;
    const phrase = genrePhrase(GENRE_NOUNS[work.type]);

    // Previous/next within the same collection, in the order the writer's page lists them.
    const siblings = tenant.data ? tenant.data.works.filter((w) => w.type === work.type) : null;
    const index = siblings ? siblings.findIndex((w) => w.id === work.id) : -1;
    const prev = siblings && index > 0 ? siblings[index - 1] : null;
    const next = siblings && index >= 0 && index < siblings.length - 1 ? siblings[index + 1] : null;
    const writerName = writer?.displayName ?? 'the writer';

    content = (
      <Animated.View entering={reduced ? undefined : FadeInUp.duration(MOTION.slow)} style={styles.article}>
        {writer ? (
          <Pressable
            onPress={openWriter}
            accessibilityRole="link"
            accessibilityLabel={`${phrase} by ${writer.displayName}. Open their page`}
            hitSlop={8}
            style={({ pressed }) => [styles.byline, { opacity: pressed ? 0.7 : 1 }]}
          >
            <Avatar
              uri={writer.avatarUrl}
              glyph={GENRE_GLYPHS[writer.genre]}
              size={30}
              accent={palette.accent}
              border={palette.glass.border}
              background={palette.glass.solid}
            />
            <ThemedText color={palette.muted} style={styles.bylineText} numberOfLines={1}>
              {phrase} by{' '}
              <ThemedText color={palette.accent} style={[styles.bylineText, { fontFamily: FONTS.serifSemiBold }]}>
                {writer.displayName}
              </ThemedText>
            </ThemedText>
          </Pressable>
        ) : null}

        <ThemedText lang={lang} type="display" color={palette.text} style={styles.title} accessibilityRole="header">
          {work.title}
        </ThemedText>
        {date ? (
          <ThemedText color={palette.muted} style={styles.date}>
            {date}
          </ThemedText>
        ) : null}
        <Fleuron accent={palette.accent} style={styles.fleuron} />

        {work.coverUrl ? <Cover uri={work.coverUrl} border={palette.glass.border} /> : null}

        <Markdown
          body={work.body}
          lang={lang}
          fontSize={17}
          lineHeight={lang === 'te' ? 34 : 30}
          color={palette.text}
          mutedColor={palette.muted}
          accent={palette.accent}
        />

        <View style={styles.claps}>
          <ClapButton workId={work.id} palette={palette} />
        </View>

        {siblings ? (
          <View
            style={styles.nav}
            accessibilityRole="list"
            accessibilityLabel={`More ${GENRE_LABELS[work.type].toLowerCase()} by ${writerName}`}
          >
            {!prev && !next ? (
              <NavCard eyebrow="← Back to home" title={writerName} align="left" palette={palette} onPress={openWriter} />
            ) : (
              <>
                {prev ? (
                  <NavCard
                    eyebrow="← Previous"
                    title={prev.title}
                    lang={prev.lang}
                    align="left"
                    palette={palette}
                    onPress={() => openWork(prev.id)}
                  />
                ) : (
                  <NavCard eyebrow="← Back to home" title={writerName} align="left" palette={palette} onPress={openWriter} />
                )}
                {next ? (
                  <NavCard
                    eyebrow="Next →"
                    title={next.title}
                    lang={next.lang}
                    align="right"
                    palette={palette}
                    onPress={() => openWork(next.id)}
                  />
                ) : (
                  <NavCard eyebrow="Back to home →" title={writerName} align="right" palette={palette} onPress={openWriter} />
                )}
              </>
            )}
          </View>
        ) : null}

        <GlassButton
          label="Share this work"
          onPress={() => void share()}
          variant="ghost"
          accent={palette.accent}
          style={styles.share}
          accessibilityLabel={`Share ${work.title}`}
        />
        <View style={styles.footLinks}>
          <Pressable
            onPress={() => void report()}
            accessibilityRole="link"
            accessibilityLabel={`Report a concern about ${work.title}`}
            hitSlop={8}
            style={({ pressed }) => [styles.report, { opacity: pressed ? 0.6 : 1 }]}
          >
            <ThemedText color={palette.muted} style={styles.reportText}>
              Report a concern
            </ThemedText>
          </Pressable>
          {writer && slug ? (
            <HideWriterLink slug={slug} name={writer.displayName} palette={palette} onHidden={toTabRoot} />
          ) : null}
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
  article: { gap: SPACE[3], paddingTop: SPACE[2] },
  byline: { flexDirection: 'row', alignItems: 'center', gap: SPACE[2], minHeight: 44, alignSelf: 'flex-start' },
  bylineText: { fontSize: 15, lineHeight: 21 },
  title: { fontSize: 32, lineHeight: 40, marginTop: SPACE[2] },
  date: { fontSize: 14, lineHeight: 20 },
  fleuron: { marginTop: SPACE[3], marginBottom: SPACE[2] },
  cover: {
    width: '100%',
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: SPACE[4],
  },
  claps: { marginTop: SPACE[8] },
  nav: { flexDirection: 'row', gap: SPACE[3], marginTop: SPACE[6] },
  navCardHit: { flex: 1 },
  navCard: { padding: SPACE[4], borderRadius: RADIUS.md, gap: 4, minHeight: 88, flex: 1 },
  navTitle: { fontSize: 17, lineHeight: 24 },
  share: { alignSelf: 'center', marginTop: SPACE[3] },
  footLinks: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: SPACE[2] },
  report: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: SPACE[3] },
  reportText: { fontSize: 14, lineHeight: 20, textAlign: 'center', textDecorationLine: 'underline' },
  stateWrap: { paddingTop: SPACE[8] },
});
