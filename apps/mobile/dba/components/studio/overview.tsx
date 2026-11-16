import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';

import { EmptyState } from '@/components/empty-state';
import { GlassButton } from '@/components/glass-button';
import { GlassCard } from '@/components/glass-card';
import { GlassHeader } from '@/components/glass-header';
import { ScreenScroll } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { FONTS, MOTION, SPACE } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';
import { adminApi, isOffline, type WorkRow } from '@/lib/api';
import { GENRE_GLYPHS, type Application } from '@/lib/types';
import { useSession } from '@/src/SessionProvider';
import { useToast } from '@/src/ToastProvider';

const ROUTES = {
  works: '/studio/works' as Href,
  newWork: '/studio/works/new' as Href,
  site: '/studio/site' as Href,
  applications: '/studio/applications' as Href,
  sites: '/studio/sites' as Href,
  deletions: '/studio/deletions' as Href,
};

const UNLINKED_COPY =
  "Your account isn't linked to a site yet. Ask the family admin to connect your login to your subdomain — then this is where you'll write.";

/**
 * The signed-in studio: counts, the one big button, and the sections the
 * web admin lists in its nav (Applications, Sites and Deletion requests only
 * for admins).
 */
export function Overview() {
  const { token, me, isAdmin, session, signOut, refreshMe } = useSession();
  const toast = useToast();
  const router = useRouter();
  const reduceMotion = useReducedMotion();

  const [works, setWorks] = useState<WorkRow[] | null>(null);
  const [pending, setPending] = useState<Application[] | null>(null);
  // Accounts waiting to be deleted (admins); null when unknown.
  const [deletions, setDeletions] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    setError(null);
    try {
      const [w, p, d] = await Promise.all([
        adminApi.listWorks(token),
        isAdmin ? adminApi.listApplications(token, 'pending') : Promise.resolve<Application[] | null>(null),
        // Only a count for the nav row — if this one call fails, the row just goes without it.
        isAdmin
          ? adminApi.listDeletionRequests(token).then(
              (list) => list.length,
              () => null,
            )
          : Promise.resolve<number | null>(null),
      ]);
      setWorks(w);
      setPending(p);
      setDeletions(d);
      setOffline(false);
    } catch (e) {
      setOffline(isOffline(e));
      setError(e instanceof Error ? e.message : "Couldn't load your studio.");
    }
  }, [token, isAdmin]);

  // Re-run whenever the overview comes back into view — after saving a
  // work, reviewing an application, or editing the site.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function onRefresh() {
    setRefreshing(true);
    await Promise.all([load(), refreshMe()]);
    setRefreshing(false);
  }

  async function onSignOut() {
    setSigningOut(true);
    try {
      await signOut();
      toast.success('Signed out.');
    } catch {
      toast.error("Couldn't sign out just now — try again.");
      setSigningOut(false);
    }
  }

  const published = works?.filter((w) => w.published).length;
  const drafts = works?.filter((w) => !w.published).length;
  // A writer whose login the admin hasn't connected to a site yet.
  const unlinked = Boolean(me && !isAdmin && !me.tenant);

  const subtitle = me
    ? (me.tenant?.displayName ?? (isAdmin ? 'Admin' : "Your account isn't linked to a site yet"))
    : (session?.user.email ?? 'Signed in');

  return (
    <ScreenScroll
      header={<GlassHeader eyebrow="Darbha" title="Studio" subtitle={subtitle} />}
      refreshing={refreshing}
      onRefresh={() => void onRefresh()}
    >
      <Animated.View entering={reduceMotion ? undefined : FadeInUp.duration(MOTION.slow)} style={styles.stack}>
        {error ? (
          <EmptyState
            glyph={GENRE_GLYPHS.other}
            title={offline ? "You're offline" : "Couldn't load your studio"}
            body={error}
            actionLabel="Try again"
            onAction={() => void load()}
          />
        ) : (
          <View style={styles.stats} accessibilityRole="summary">
            <StatCard
              value={published}
              label="published"
              onPress={() => router.push(ROUTES.works)}
              hint="Opens your works"
            />
            <StatCard
              value={drafts}
              label="drafts"
              onPress={() => router.push(ROUTES.works)}
              hint="Opens your works"
            />
            {isAdmin ? (
              <StatCard
                value={pending?.length}
                label="pending"
                onPress={() => router.push(ROUTES.applications)}
                hint="Opens applications"
              />
            ) : null}
          </View>
        )}

        {unlinked ? (
          <GlassCard padded style={styles.unlinked}>
            <ThemedText type="label">Not connected yet</ThemedText>
            <ThemedText type="muted" style={styles.unlinkedBody}>
              {UNLINKED_COPY}
            </ThemedText>
          </GlassCard>
        ) : (
          <GlassButton label="Write something new" onPress={() => router.push(ROUTES.newWork)} block />
        )}

        <GlassCard>
          <NavRow
            title="Works"
            detail={
              works
                ? works.length === 0
                  ? 'Nothing written here yet'
                  : `${works.length} ${works.length === 1 ? 'piece' : 'pieces'}, drafts included`
                : 'Everything you have written'
            }
            onPress={() => router.push(ROUTES.works)}
          />
          <NavRow
            title="My Site"
            detail={isAdmin ? 'Curate any writer’s corner' : 'Name, tagline, bio, photo and theme'}
            onPress={() => router.push(ROUTES.site)}
            last={!isAdmin}
          />
          {isAdmin ? (
            <>
              <NavRow
                title="Applications"
                detail={
                  pending
                    ? pending.length === 0
                      ? 'No one waiting'
                      : `${pending.length} waiting for a reply`
                    : 'Writers asking for a corner'
                }
                onPress={() => router.push(ROUTES.applications)}
              />
              <NavRow
                title="Sites"
                detail="Every writer’s corner, visible or hidden"
                onPress={() => router.push(ROUTES.sites)}
              />
              <NavRow
                title="Deletion requests"
                detail={
                  deletions === null
                    ? 'Accounts their owners asked to delete'
                    : deletions === 0
                      ? 'No one waiting'
                      : `${deletions} waiting to be deleted`
                }
                onPress={() => router.push(ROUTES.deletions)}
                last
              />
            </>
          ) : null}
        </GlassCard>

        <View style={styles.footer}>
          <ThemedText type="muted" numberOfLines={1} style={styles.footerText}>
            Signed in as {session?.user.email ?? 'a writer'}
          </ThemedText>
          <GlassButton
            label="Sign out"
            variant="ghost"
            small
            loading={signingOut}
            onPress={() => void onSignOut()}
          />
        </View>
      </Animated.View>
    </ScreenScroll>
  );
}

function StatCard({
  value,
  label,
  onPress,
  hint,
}: {
  value: number | undefined;
  label: string;
  onPress: () => void;
  hint: string;
}) {
  const { colors } = useAppTheme();
  const shown = value === undefined ? '–' : String(value);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={value === undefined ? `${label}, loading` : `${shown} ${label}`}
      accessibilityHint={hint}
      style={({ pressed }) => [styles.stat, { transform: [{ scale: pressed ? 0.97 : 1 }] }]}
    >
      <GlassCard padded style={styles.statCard}>
        <ThemedText
          type="display"
          color={value === undefined ? colors.muted : colors.text}
          style={styles.statValue}
        >
          {shown}
        </ThemedText>
        <ThemedText type="muted" style={styles.statLabel}>
          {label}
        </ThemedText>
      </GlassCard>
    </Pressable>
  );
}

function NavRow({
  title,
  detail,
  onPress,
  last = false,
}: {
  title: string;
  detail: string;
  onPress: () => void;
  last?: boolean;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={detail}
      style={({ pressed }) => [
        styles.row,
        !last && { borderBottomColor: colors.border, borderBottomWidth: StyleSheet.hairlineWidth },
        pressed && { backgroundColor: colors.accentSoft },
      ]}
    >
      <View style={styles.rowText}>
        <ThemedText style={styles.rowTitle}>{title}</ThemedText>
        <ThemedText type="muted" numberOfLines={1}>
          {detail}
        </ThemedText>
      </View>
      <ThemedText color={colors.muted} style={styles.chevron} accessibilityElementsHidden>
        ›
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stack: { gap: SPACE[4] },
  stats: { flexDirection: 'row', gap: SPACE[3] },
  stat: { flex: 1 },
  statCard: { gap: 2, minHeight: 96, justifyContent: 'flex-end' },
  statValue: { fontSize: 30, lineHeight: 36 },
  statLabel: { fontSize: 13, lineHeight: 18 },
  unlinked: { gap: SPACE[2] },
  unlinkedBody: { fontSize: 15, lineHeight: 22 },
  row: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[3],
    paddingHorizontal: SPACE[4],
    paddingVertical: SPACE[3],
  },
  rowText: { flex: 1, gap: 1 },
  rowTitle: { fontFamily: FONTS.serifSemiBold, fontSize: 17, lineHeight: 24 },
  chevron: { fontSize: 26, lineHeight: 28, marginTop: -2 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE[3],
    paddingHorizontal: SPACE[1],
  },
  footerText: { flex: 1 },
});
