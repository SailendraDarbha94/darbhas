import { useRouter, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';

import { EmptyState } from '@/components/empty-state';
import { GlassButton } from '@/components/glass-button';
import { GlassCard } from '@/components/glass-card';
import { GlassHeader } from '@/components/glass-header';
import { HiddenWritersNote } from '@/components/hidden-writers-note';
import { ScreenScroll } from '@/components/screen';
import { SectionHeading } from '@/components/section-heading';
import { TenantCard, TenantCardSkeleton } from '@/components/tenant-card';
import { ThemedText } from '@/components/themed-text';
import { FONTS, MOTION, SPACE } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';
import { useTenants } from '@/hooks/use-public-data';
import { ApiError, isOffline, SITE_DOMAIN } from '@/lib/api';
import { readerRoutes } from '@/lib/reader-routes';
import { usePreferences } from '@/src/PreferencesProvider';

const routes = readerRoutes('writers');

/** The gallery: every Darbha with a site, the memorial first, and the door for the next one. */
export default function WritersScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const reduced = useReducedMotion();
  const tenants = useTenants();
  const { isHidden } = usePreferences();

  const apply = () => router.push('/apply' as Href);
  const openWriter = (slug: string) => router.push(routes.writer(slug));

  let gallery: React.ReactNode;
  if (tenants.loading) {
    gallery = (
      <View style={styles.list} accessibilityLabel="Loading the writers" accessibilityRole="progressbar">
        <TenantCardSkeleton />
        <TenantCardSkeleton />
        <TenantCardSkeleton />
      </View>
    );
  } else if (!tenants.data) {
    const offline = isOffline(tenants.error);
    gallery = (
      <EmptyState
        title={offline ? "Couldn't reach darbha.info" : 'The gallery is waking up'}
        body={
          offline
            ? 'Check your connection and try again.'
            : tenants.error instanceof ApiError
              ? tenants.error.message
              : 'Check back in a moment.'
        }
        actionLabel="Try again"
        onAction={() => void tenants.refresh()}
        busy={tenants.refreshing}
      />
    );
  } else if (tenants.data.length === 0) {
    gallery = (
      <EmptyState
        title="No writers hosted yet"
        body={`Be the first — apply for your own corner of ${SITE_DOMAIN}.`}
        actionLabel="Apply for a subdomain"
        onAction={apply}
      />
    );
  } else {
    // Writers the reader has hidden on this phone stay out of the gallery.
    const visible = tenants.data.filter((tenant) => !isHidden(tenant.slug));
    gallery =
      visible.length === 0 ? (
        <EmptyState
          title="Everyone here is hidden"
          body="You’ve hidden every writer on this phone. Show them again in Settings."
          actionLabel="Open Settings"
          onAction={() => router.navigate('/settings' as Href)}
        />
      ) : (
        <Animated.View entering={reduced ? undefined : FadeInUp.duration(MOTION.slow)} style={styles.list}>
          <SectionHeading title="The Darbhas, so far" />
          {visible.map((tenant) => (
            <TenantCard key={tenant.id} tenant={tenant} onPress={() => openWriter(tenant.slug)} />
          ))}
          <HiddenWritersNote />
        </Animated.View>
      );
  }

  return (
    <ScreenScroll
      refreshing={tenants.refreshing}
      onRefresh={() => void tenants.refresh()}
      header={
        <GlassHeader
          eyebrow="The family"
          title="Writers"
          subtitle="Poetry, plays and travel essays — each Darbha with their own corner of the internet."
        />
      }
    >
      {gallery}

      <GlassCard padded style={styles.cta} accessibilityRole="summary">
        <ThemedText style={styles.ctaText}>
          Get your own{' '}
          <ThemedText style={[styles.ctaText, { fontFamily: FONTS.serifSemiBold, color: colors.text }]}>
            yourname.{SITE_DOMAIN}
          </ThemedText>
          {'\n'}to share your works.
        </ThemedText>
        <GlassButton label="Apply for a subdomain" onPress={apply} style={styles.ctaButton} />
      </GlassCard>
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  list: { gap: SPACE[4] },
  cta: { alignItems: 'center', gap: SPACE[5], paddingVertical: SPACE[8], marginTop: SPACE[4] },
  ctaText: { textAlign: 'center', fontSize: 22, lineHeight: 30 },
  // GlassButton defaults to alignSelf flex-start, which would beat the card's centring.
  ctaButton: { alignSelf: 'center' },
});
