import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';

import { EmptyState } from '@/components/empty-state';
import { GlassButton } from '@/components/glass-button';
import { GlassCard } from '@/components/glass-card';
import { GlassHeader } from '@/components/glass-header';
import { ScreenScroll } from '@/components/screen';
import { SectionHeading } from '@/components/section-heading';
import { TagPill } from '@/components/tag-pill';
import { ThemedText } from '@/components/themed-text';
import { MOTION, SPACE } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';
import { adminApi, isOffline, type WorkRow } from '@/lib/api';
import { formatDate, GENRE_GLYPHS, GENRE_LABELS } from '@/lib/types';
import { useSession } from '@/src/SessionProvider';
import { useToast } from '@/src/ToastProvider';

const NEW_WORK = '/studio/works/new' as Href;
const STUDIO = '/studio' as Href;

/** Consecutive rows from one writer, so an admin's list reads site by site. */
interface Group {
  key: string;
  heading: string | null;
  works: WorkRow[];
}

function groupByWriter(works: WorkRow[], byWriter: boolean): Group[] {
  if (!byWriter) return [{ key: 'all', heading: null, works }];
  const groups: Group[] = [];
  for (const work of works) {
    const key = work.tenant?.slug ?? work.tenantId;
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.works.push(work);
    else groups.push({ key, heading: work.tenant?.displayName ?? 'Unknown writer', works: [work] });
  }
  return groups;
}

/**
 * Every work the caller can manage: their own site for writers, every site
 * for admins. Mirrors apps/web/app/admin/works/page.tsx, one glass card per row.
 */
export default function WorksScreen() {
  const { token, isAdmin, loading: sessionLoading } = useSession();
  const toast = useToast();
  const router = useRouter();
  const { colors } = useAppTheme();
  const reduceMotion = useReducedMotion();

  const [works, setWorks] = useState<WorkRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  /** Resolves to the error message on failure, so callers can decide how to show it. */
  const load = useCallback(async (): Promise<string | null> => {
    if (!token) return null;
    setError(null);
    try {
      setWorks(await adminApi.listWorks(token));
      setOffline(false);
      return null;
    } catch (e) {
      const message = e instanceof Error ? e.message : "Couldn't load your works.";
      setOffline(isOffline(e));
      setError(message);
      return message;
    }
  }, [token]);

  // The editor pops back here after saving; refetch so the row reflects it.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function onRefresh() {
    setRefreshing(true);
    const failure = await load();
    setRefreshing(false);
    // A failed refresh keeps the list on screen and says so.
    if (failure && works) toast.error(failure);
  }

  function openEditor(work: WorkRow) {
    router.push(`/studio/works/${work.id}` as Href);
  }

  function confirmDelete(work: WorkRow) {
    if (!token || deletingId) return;
    Alert.alert(`Delete "${work.title}"?`, 'This cannot be undone.', [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void remove(work) },
    ]);
  }

  async function remove(work: WorkRow) {
    if (!token) return;
    setDeletingId(work.id);
    try {
      await adminApi.deleteWork(token, work.id);
      setWorks((prev) => prev?.filter((w) => w.id !== work.id) ?? prev);
      toast.success(`Deleted "${work.title}"`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed to delete — try again.');
    } finally {
      setDeletingId(null);
    }
  }

  const published = works?.filter((w) => w.published).length ?? 0;
  const drafts = works ? works.length - published : 0;
  const subtitle = works
    ? works.length === 0
      ? 'Nothing written here yet'
      : `${published} published · ${drafts} ${drafts === 1 ? 'draft' : 'drafts'}`
    : 'Everything you have written, drafts included';

  const header = (
    <GlassHeader
      eyebrow="Studio"
      title="Works"
      subtitle={subtitle}
      onBack={() => router.back()}
      right={
        token ? (
          <GlassButton
            label="New"
            small
            variant="secondary"
            onPress={() => router.push(NEW_WORK)}
            accessibilityLabel="New work"
          />
        ) : undefined
      }
    />
  );

  if (!sessionLoading && !token) {
    return (
      <ScreenScroll header={header}>
        <EmptyState
          glyph={GENRE_GLYPHS.poem}
          title="Sign in to see your works"
          body="The studio keeps drafts private, so it needs to know who's asking."
          actionLabel="Go to the studio"
          onAction={() => router.navigate(STUDIO)}
        />
      </ScreenScroll>
    );
  }

  return (
    <ScreenScroll header={header} refreshing={refreshing} onRefresh={() => void onRefresh()}>
      {error && !works ? (
        <EmptyState
          glyph={GENRE_GLYPHS.other}
          title={offline ? "You're offline" : "Couldn't load your works"}
          body={error}
          actionLabel="Try again"
          onAction={() => void load()}
        />
      ) : !works ? (
        <View style={styles.loading} accessibilityRole="progressbar" accessibilityLabel="Fetching your works">
          <ActivityIndicator color={colors.accent} />
          <ThemedText type="muted">Fetching your works…</ThemedText>
        </View>
      ) : works.length === 0 ? (
        <EmptyState
          glyph={GENRE_GLYPHS.poem}
          title="Nothing here yet"
          body="Write your first piece — it stays a private draft until you publish it."
          actionLabel="Write something new"
          onAction={() => router.push(NEW_WORK)}
        />
      ) : (
        <Animated.View entering={reduceMotion ? undefined : FadeInUp.duration(MOTION.slow)} style={styles.list}>
          {groupByWriter(works, isAdmin).map((group) => (
            <View key={group.key} style={styles.group}>
              {group.heading ? <SectionHeading title={group.heading} glyph={GENRE_GLYPHS.other} /> : null}
              {group.works.map((work) => (
                <WorkRowCard
                  key={work.id}
                  work={work}
                  showTenant={isAdmin}
                  deleting={deletingId === work.id}
                  deleteDisabled={deletingId !== null}
                  onPress={() => openEditor(work)}
                  onDelete={() => confirmDelete(work)}
                />
              ))}
            </View>
          ))}
        </Animated.View>
      )}
    </ScreenScroll>
  );
}

function WorkRowCard({
  work,
  showTenant,
  deleting,
  deleteDisabled,
  onPress,
  onDelete,
}: {
  work: WorkRow;
  showTenant: boolean;
  deleting: boolean;
  deleteDisabled: boolean;
  onPress: () => void;
  onDelete: () => void;
}) {
  const { colors } = useAppTheme();
  const status = work.published ? 'published' : 'draft';
  const visibleTags = work.tags.slice(0, 3);
  const moreTags = work.tags.length - visibleTags.length;

  // The row and Delete are siblings: nested inside an accessible Pressable,
  // Delete would be unreachable with VoiceOver.
  return (
    <GlassCard style={styles.row}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Edit "${work.title}", ${GENRE_LABELS[work.type]}, ${status}`}
        style={({ pressed }) => [styles.rowBody, { opacity: pressed ? 0.7 : 1 }]}
      >
        <ThemedText type="subtitle" lang={work.lang} numberOfLines={2}>
          {work.title}
        </ThemedText>
        <View style={styles.pills}>
          <TagPill label={GENRE_LABELS[work.type]} accent={colors.muted} />
          <TagPill label={status} accent={work.published ? colors.success : colors.accent} />
          {showTenant && work.tenant ? (
            <ThemedText type="muted" numberOfLines={1} style={styles.slug}>
              {work.tenant.slug}
            </ThemedText>
          ) : null}
        </View>
        {visibleTags.length > 0 ? (
          <ThemedText type="muted" numberOfLines={1}>
            {visibleTags.join(' · ')}
            {moreTags > 0 ? `  +${moreTags}` : ''}
          </ThemedText>
        ) : null}
        <ThemedText type="muted" style={styles.updated}>
          Updated {formatDate(work.updatedAt)}
        </ThemedText>
      </Pressable>
      <GlassButton
        label="Delete"
        variant="danger"
        small
        onPress={onDelete}
        loading={deleting}
        disabled={deleteDisabled && !deleting}
        accessibilityLabel={`Delete "${work.title}"`}
      />
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  loading: { alignItems: 'center', gap: SPACE[3], paddingVertical: SPACE[10] },
  list: { gap: SPACE[4] },
  group: { gap: SPACE[3] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[3],
    padding: SPACE[4],
  },
  rowBody: { flex: 1, gap: 6 },
  pills: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  slug: { fontSize: 12, lineHeight: 16 },
  updated: { fontSize: 12, lineHeight: 16 },
});
