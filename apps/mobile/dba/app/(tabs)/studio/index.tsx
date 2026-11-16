import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/empty-state';
import { GlassHeader } from '@/components/glass-header';
import { Screen, ScreenScroll } from '@/components/screen';
import { Overview } from '@/components/studio/overview';
import { SignIn } from '@/components/studio/sign-in';
import { ThemedText } from '@/components/themed-text';
import { SPACE } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';
import { SITE_DOMAIN } from '@/lib/api';
import { GENRE_GLYPHS } from '@/lib/types';
import { useSession } from '@/src/SessionProvider';

const WEB_STUDIO_URL = `https://admin.${SITE_DOMAIN}`;

/**
 * The Studio tab's root: a gate. Builds without Supabase keys explain
 * themselves; otherwise the stored session decides between sign-in and the
 * overview.
 */
export default function StudioScreen() {
  const { configured, loading, session } = useSession();
  const { colors } = useAppTheme();

  if (!configured) {
    return (
      <ScreenScroll
        header={<GlassHeader eyebrow="Darbha" title="Studio" subtitle="Where the family's writing is made." />}
      >
        <EmptyState
          glyph={GENRE_GLYPHS.poem}
          title="Sign-in isn't set up in this build"
          body={`This copy of the app was built without the studio's sign-in keys, so writers can't sign in here. Reading works as usual — to write, use the studio at admin.${SITE_DOMAIN}.`}
          actionLabel="Open the web studio"
          onAction={() => void Linking.openURL(WEB_STUDIO_URL)}
        />
      </ScreenScroll>
    );
  }

  if (loading) {
    return (
      <Screen>
        <View style={styles.center} accessibilityRole="progressbar" accessibilityLabel="Opening the studio">
          <ActivityIndicator color={colors.accent} />
          <ThemedText type="muted">Opening the studio…</ThemedText>
        </View>
      </Screen>
    );
  }

  if (!session) return <SignIn />;

  return <Overview />;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: SPACE[3] },
});
