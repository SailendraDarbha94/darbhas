import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';

import { EmptyState } from '@/components/empty-state';
import { FeedCard, FeedCardSkeleton } from '@/components/feed-card';
import { HiddenWritersNote } from '@/components/hidden-writers-note';
import { ScreenScroll } from '@/components/screen';
import { SectionHeading } from '@/components/section-heading';
import { Segmented } from '@/components/segmented';
import { ThemedText } from '@/components/themed-text';
import { Wordmark } from '@/components/wordmark';
import { MOTION, SPACE } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';
import { useBrowseWriters } from '@/hooks/use-browse-writers';
import { useFeed } from '@/hooks/use-public-data';
import { ApiError, isOffline } from '@/lib/api';
import type { FeedWindow } from '@/lib/prefs';
import { readerRoutes } from '@/lib/reader-routes';
import type { FeedWork } from '@/lib/types';
import { usePreferences } from '@/src/PreferencesProvider';

const WINDOW_DAYS: Record<FeedWindow, number> = { week: 7, month: 30 };
const WINDOW_OPTIONS: { value: FeedWindow; label: string }[] = [
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
];
const EARLIER_LIMIT = 6;
const routes = readerRoutes('home');

function summarise(items: FeedWork[]): string {
  const writers = new Set(items.map((w) => w.tenant.id)).size;
  const pieces = `${items.length} ${items.length === 1 ? 'piece' : 'pieces'}`;
  return `${pieces} · ${writers} ${writers === 1 ? 'writer' : 'writers'}`;
}

/** Home: what the family has published lately, newest first. */
export default function HomeScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const reduced = useReducedMotion();
  const { feedWindow, setFeedWindow, isHidden } = usePreferences();

  // Writers the reader has hidden are dropped before anything is counted, so a window
  // that holds only their work reads as empty and falls through like any quiet one.
  const visible = (items: FeedWork[] | null | undefined) => items?.filter((w) => !isHidden(w.tenant.slug));

  const feed = useFeed(WINDOW_DAYS[feedWindow]);
  const shown = visible(feed.data);
  const weekIsEmpty = feedWindow === 'week' && shown?.length === 0;
  // Only asked for when the week is quiet, to offer the month instead.
  const month = useFeed(30, { enabled: weekIsEmpty });
  const monthShown = visible(month.data);
  const monthHasItems = (monthShown?.length ?? 0) > 0;
  // A quiet month shouldn't leave Home bare: fall back to the latest pieces from the past year.
  const monthIsEmpty = feedWindow === 'week' ? monthShown?.length === 0 : shown?.length === 0;
  const earlier = useFeed(365, { enabled: monthIsEmpty });
  const earlierItems = (visible(earlier.data) ?? []).slice(0, EARLIER_LIMIT);

  const openWork = (item: FeedWork) => router.push(routes.work(item.tenant.slug, item.id));
  const browseWriters = useBrowseWriters();

  let body: React.ReactNode;
  if (feed.loading || (shown?.length === 0 && (month.loading || earlier.loading))) {
    body = (
      <View style={styles.list} accessibilityLabel="Loading the latest writing" accessibilityRole="progressbar">
        <FeedCardSkeleton />
        <FeedCardSkeleton />
        <FeedCardSkeleton />
      </View>
    );
  } else if (!feed.data || !shown) {
    const offline = isOffline(feed.error);
    body = (
      <EmptyState
        title={offline ? "Couldn't reach darbha.info" : "The feed didn't load"}
        body={
          offline
            ? 'Check your connection and try again.'
            : feed.error instanceof ApiError
              ? feed.error.message
              : 'Something went wrong on our side. Try again in a moment.'
        }
        actionLabel="Try again"
        onAction={() => void feed.refresh()}
        busy={feed.refreshing}
      />
    );
  } else if (shown.length === 0 && earlierItems.length > 0) {
    body = (
      <Animated.View entering={reduced ? undefined : FadeInUp.duration(MOTION.slow)} style={styles.list}>
        <ThemedText type="muted">
          Nothing new in the last {feedWindow === 'week' ? 'seven' : 'thirty'} days. Here’s the latest from the family.
        </ThemedText>
        <SectionHeading title="Earlier from the family" />
        {earlierItems.map((item) => (
          <FeedCard key={item.id} item={item} onPress={() => openWork(item)} />
        ))}
      </Animated.View>
    );
  } else if (shown.length === 0) {
    body =
      feedWindow === 'week' ? (
        <EmptyState
          title="A quiet week"
          body={
            monthHasItems
              ? 'Nothing new in the last seven days, but the month has more.'
              : 'Nothing new in the last seven days — the writers are between pieces. Their earlier work is a tap away.'
          }
          actionLabel={monthHasItems ? 'Show this month' : 'Browse the writers'}
          onAction={monthHasItems ? () => setFeedWindow('month') : browseWriters}
        />
      ) : (
        <EmptyState
          title="A quiet month"
          body="Nothing published in the last thirty days. Meet the writers and read what came before."
          actionLabel="Browse the writers"
          onAction={browseWriters}
        />
      );
  } else {
    body = (
      <Animated.View entering={reduced ? undefined : FadeInUp.duration(MOTION.slow)} style={styles.list}>
        <SectionHeading
          title="Just published"
          right={
            <ThemedText type="muted" style={styles.count}>
              {summarise(shown)}
            </ThemedText>
          }
        />
        {shown.map((item) => (
          <FeedCard key={item.id} item={item} onPress={() => openWork(item)} />
        ))}
        {feed.error ? (
          <ThemedText type="muted" style={styles.staleNote} accessibilityLiveRegion="polite">
            Couldn’t refresh — showing what loaded last time.
          </ThemedText>
        ) : null}
      </Animated.View>
    );
  }

  return (
    <ScreenScroll refreshing={feed.refreshing} onRefresh={() => void feed.refresh()}>
      <View style={styles.masthead}>
        <ThemedText type="label" color={colors.accent} style={styles.eyebrow}>
          One surname · many voices
        </ThemedText>
        <Wordmark size={36} />
        <ThemedText type="muted" style={styles.strap}>
          A legacy of writers, travellers & narrators.
        </ThemedText>
      </View>

      <Segmented
        options={WINDOW_OPTIONS}
        value={feedWindow}
        onChange={setFeedWindow}
        accessibilityLabel="How far back to look"
      />

      {body}
      {feed.data ? <HiddenWritersNote /> : null}
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  masthead: { gap: SPACE[2], paddingTop: SPACE[2] },
  eyebrow: { letterSpacing: 2.6 },
  strap: { fontSize: 16, lineHeight: 24 },
  list: { gap: SPACE[4] },
  count: { fontSize: 13, lineHeight: 18 },
  staleNote: { textAlign: 'center', fontSize: 13, lineHeight: 18, marginTop: SPACE[1] },
});
