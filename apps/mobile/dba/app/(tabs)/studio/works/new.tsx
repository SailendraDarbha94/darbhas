import { useRouter, type Href } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/empty-state';
import { GlassHeader } from '@/components/glass-header';
import { Screen, ScreenScroll } from '@/components/screen';
import { WorkEditor } from '@/components/studio/work-editor';
import { ThemedText } from '@/components/themed-text';
import { SPACE } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';
import { GENRE_GLYPHS } from '@/lib/types';
import { useSession } from '@/src/SessionProvider';

const STUDIO = '/studio' as Href;

/** A blank manuscript. The editor owns the whole screen once we know who's writing. */
export default function NewWorkScreen() {
  const { token, loading } = useSession();
  const router = useRouter();
  const { colors } = useAppTheme();

  if (loading) {
    return (
      <Screen>
        <View style={styles.center} accessibilityRole="progressbar" accessibilityLabel="Opening the editor">
          <ActivityIndicator color={colors.accent} />
          <ThemedText type="muted">Opening the editor…</ThemedText>
        </View>
      </Screen>
    );
  }

  if (!token) {
    return (
      <ScreenScroll header={<GlassHeader eyebrow="Studio" title="New work" onBack={() => router.back()} />}>
        <EmptyState
          glyph={GENRE_GLYPHS.poem}
          title="Sign in to write"
          body="New pieces are saved to your site, so the studio needs to know who's writing."
          actionLabel="Go to the studio"
          onAction={() => router.navigate(STUDIO)}
        />
      </ScreenScroll>
    );
  }

  return <WorkEditor />;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: SPACE[3] },
});
