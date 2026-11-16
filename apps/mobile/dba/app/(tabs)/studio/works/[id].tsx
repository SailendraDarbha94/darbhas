import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/empty-state';
import { GlassHeader } from '@/components/glass-header';
import { ScreenScroll } from '@/components/screen';
import { WorkEditor } from '@/components/studio/work-editor';
import { ThemedText } from '@/components/themed-text';
import { SPACE } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';
import { adminApi, ApiError, isOffline } from '@/lib/api';
import { GENRE_GLYPHS, type Work } from '@/lib/types';
import { useSession } from '@/src/SessionProvider';

const STUDIO = '/studio' as Href;
const WORKS = '/studio/works' as Href;

/** Loads one work for the editor; the editor itself takes over once it's here. */
export default function EditWorkScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token, loading: sessionLoading } = useSession();
  const router = useRouter();
  const { colors } = useAppTheme();

  const [work, setWork] = useState<Work | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [missing, setMissing] = useState(false);
  // Bumped by "Try again"; the effect below re-runs for it.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!token || !id) return;
    let cancelled = false;
    adminApi
      .getWork(token, id)
      .then((loaded) => {
        if (cancelled) return;
        setWork(loaded);
        setOffline(false);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setOffline(isOffline(e));
        setMissing(e instanceof ApiError && (e.status === 404 || e.status === 403));
        setError(e instanceof Error ? e.message : "Couldn't open this work.");
      });
    return () => {
      cancelled = true;
    };
  }, [token, id, attempt]);

  const retry = useCallback(() => {
    setError(null);
    setMissing(false);
    setAttempt((n) => n + 1);
  }, []);

  const header = <GlassHeader eyebrow="Studio" title="Edit work" onBack={() => router.back()} />;

  if (!sessionLoading && !token) {
    return (
      <ScreenScroll header={header}>
        <EmptyState
          glyph={GENRE_GLYPHS.poem}
          title="Sign in to edit"
          body="Drafts are private to their writer, so the studio needs to know who's asking."
          actionLabel="Go to the studio"
          onAction={() => router.navigate(STUDIO)}
        />
      </ScreenScroll>
    );
  }

  if (error) {
    return (
      <ScreenScroll header={header}>
        {missing ? (
          <EmptyState
            glyph={GENRE_GLYPHS.other}
            title="That work isn't here"
            body="It may have been deleted, or it belongs to another writer's site."
            actionLabel="Back to works"
            onAction={() => router.navigate(WORKS)}
          />
        ) : (
          <EmptyState
            glyph={GENRE_GLYPHS.other}
            title={offline ? "You're offline" : "Couldn't open this work"}
            body={error}
            actionLabel="Try again"
            onAction={retry}
          />
        )}
      </ScreenScroll>
    );
  }

  if (!work) {
    return (
      <ScreenScroll header={header}>
        <View style={styles.loading} accessibilityRole="progressbar" accessibilityLabel="Opening the work">
          <ActivityIndicator color={colors.accent} />
          <ThemedText type="muted">Opening the work…</ThemedText>
        </View>
      </ScreenScroll>
    );
  }

  return <WorkEditor key={work.id} work={work} />;
}

const styles = StyleSheet.create({
  loading: { alignItems: 'center', gap: SPACE[3], paddingVertical: SPACE[10] },
});
