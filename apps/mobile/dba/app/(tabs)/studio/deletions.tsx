import * as Haptics from 'expo-haptics';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';

import { EmptyState } from '@/components/empty-state';
import { GlassButton } from '@/components/glass-button';
import { GlassCard } from '@/components/glass-card';
import { GlassHeader } from '@/components/glass-header';
import { ScreenScroll } from '@/components/screen';
import { TagPill } from '@/components/tag-pill';
import { ThemedText } from '@/components/themed-text';
import { FONTS, MOTION, SPACE } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';
import { adminApi, isOffline, SITE_DOMAIN } from '@/lib/api';
import { formatDate, type DeletionRequest } from '@/lib/types';
import { useSession } from '@/src/SessionProvider';
import { useToast } from '@/src/ToastProvider';

/** The site's name when there is one, else the login's email; null when neither is left. */
function nameOf(request: DeletionRequest): string | null {
  return request.tenant?.displayName ?? request.email ?? null;
}

function worksLabel(count: number): string {
  return `${count} ${count === 1 ? 'work' : 'works'}`;
}

/**
 * Admin: accounts whose owners asked to be deleted, oldest first. Completing
 * one removes the login, the application and (unless another writer shares
 * it) the site with its works and photos — the same as the web dashboard.
 */
export default function DeletionsScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const toast = useToast();
  const reduceMotion = useReducedMotion();
  const { session, token, me, isAdmin, loading: sessionLoading, refreshMe, signOut } = useSession();

  const [requests, setRequests] = useState<DeletionRequest[] | null>(null);
  // When the list was fetched; "overdue" is judged against this, not the render clock.
  const [checkedAt, setCheckedAt] = useState(0);
  const [error, setError] = useState<unknown>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  /** Resolves to the failure, if any, so each caller decides how to show it. */
  const load = useCallback(async (): Promise<unknown> => {
    if (!token || !isAdmin) return null;
    try {
      const list = await adminApi.listDeletionRequests(token);
      setRequests(list);
      setCheckedAt(Date.now());
      setError(null);
      return null;
    } catch (e) {
      setError(e);
      return e;
    }
  }, [token, isAdmin]);

  // Re-run whenever the screen comes back into view, so a request made or
  // cancelled since (in the app or on the web) shows up.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  function describe(e: unknown, fallback: string) {
    return isOffline(e)
      ? "Couldn't reach darbha.info — check your connection and try again."
      : e instanceof Error
        ? e.message
        : fallback;
  }

  /** Pull-to-refresh, "Try again", and after a deletion. A failed refresh keeps the list and toasts. */
  async function refresh(spinner = true) {
    if (spinner) setRefreshing(true);
    const failed = await load();
    if (spinner) setRefreshing(false);
    if (failed && requests) toast.error(describe(failed, "Couldn't refresh deletion requests."));
  }

  async function complete(request: DeletionRequest) {
    if (!token) return;
    setBusyId(request.userId);
    try {
      const result = await adminApi.completeDeletion(token, request.userId);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      toast.success(result.deletedSite ? 'Account deleted. Their site is gone too.' : 'Account deleted.');
      // The button is off for your own request; should one slip through, this
      // login no longer exists, so sign out rather than refetch with it.
      if (request.userId === session?.user.id) {
        await signOut();
        return;
      }
      setRequests((prev) => prev?.filter((r) => r.userId !== request.userId) ?? prev);
      await refresh(false);
    } catch (e) {
      toast.error(
        isOffline(e)
          ? "Couldn't reach darbha.info — the deletion may not have finished. Check your connection, then look at the list again."
          : e instanceof Error
            ? e.message
            : 'Failed to delete the account — try again.',
      );
      // Show what the server has now, without a second toast: a dropped
      // connection may have let part of it run, and a 409 means the request
      // was already withdrawn.
      void load();
    } finally {
      setBusyId(null);
    }
  }

  function confirmComplete(request: DeletionRequest) {
    const name = nameOf(request);
    const site =
      request.tenant && !request.siteShared
        ? `, their site ${request.tenant.slug}.${SITE_DOMAIN} and its ${worksLabel(request.tenant.workCount)}`
        : '';
    Alert.alert(
      name ? `Delete ${name}'s account?` : 'Delete this account?',
      `This deletes their login${site} and their application. It can't be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete account', style: 'destructive', onPress: () => void complete(request) },
      ],
    );
  }

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/studio'));
  const header = (
    <GlassHeader
      title="Deletion requests"
      subtitle={requests ? (requests.length ? `${requests.length} waiting` : 'Nothing waiting') : undefined}
      onBack={goBack}
    />
  );

  // ---- gates ----
  if (sessionLoading) {
    return (
      <ScreenScroll header={header}>
        <EmptyState title="Opening the studio…" body="Checking who's signed in." />
      </ScreenScroll>
    );
  }
  if (!token) {
    return (
      <ScreenScroll header={header}>
        <EmptyState
          title="Sign in to see deletion requests"
          body="The family admin signs in from the Studio tab."
          actionLabel="Go to Studio"
          onAction={() => router.replace('/studio')}
        />
      </ScreenScroll>
    );
  }
  if (!me) {
    return (
      <ScreenScroll header={header} onRefresh={() => void refreshMe()} refreshing={false}>
        <EmptyState
          title="Checking your role…"
          body="Loading your studio profile from darbha.info."
          actionLabel="Try again"
          onAction={() => void refreshMe()}
        />
      </ScreenScroll>
    );
  }
  if (!isAdmin) {
    return (
      <ScreenScroll header={header}>
        <EmptyState
          title="Admins only"
          body="Accounts are deleted by the family admin. To delete your own, open Settings → Delete my account."
          actionLabel="Back to Studio"
          onAction={goBack}
        />
      </ScreenScroll>
    );
  }
  if (error && !requests) {
    return (
      <ScreenScroll header={header} onRefresh={() => void refresh()} refreshing={refreshing}>
        <EmptyState
          title={isOffline(error) ? "You're offline" : "Couldn't load deletion requests"}
          body={describe(error, 'Something went wrong on our side.')}
          actionLabel="Try again"
          onAction={() => void refresh()}
          busy={refreshing}
        />
      </ScreenScroll>
    );
  }
  if (!requests) {
    return (
      <ScreenScroll header={header}>
        <EmptyState
          title="Fetching deletion requests…"
          body="Everyone who has asked for their account to be deleted."
        />
      </ScreenScroll>
    );
  }

  return (
    <ScreenScroll header={header} onRefresh={() => void refresh()} refreshing={refreshing}>
      <Animated.View entering={reduceMotion ? undefined : FadeInUp.duration(MOTION.slow)} style={styles.stack}>
        {requests.length === 0 ? (
          <EmptyState
            title="No deletion requests"
            body="When someone asks for their account to be deleted, it shows up here."
          />
        ) : (
          requests.map((request) => {
            const busy = busyId === request.userId;
            const overdue = new Date(request.dueBy).getTime() < checkedAt;
            // Completing your own request would delete this login mid-way; another admin does it.
            const isSelf = request.userId === session?.user.id;
            return (
              <GlassCard key={request.userId} padded style={styles.card}>
                <View style={styles.topRow}>
                  <View style={styles.titleBlock}>
                    <ThemedText type="subtitle">{nameOf(request) ?? 'Unnamed account'}</ThemedText>
                    <ThemedText type="muted">
                      Requested {formatDate(request.requestedAt)} ·{' '}
                      {overdue ? (
                        <ThemedText type="muted" color={colors.danger} style={styles.overdue}>
                          overdue since {formatDate(request.dueBy)}
                        </ThemedText>
                      ) : (
                        `due ${formatDate(request.dueBy)}`
                      )}
                    </ThemedText>
                  </View>
                  {request.role === 'admin' ? <TagPill label="admin" /> : null}
                </View>

                {request.email ? (
                  <ContactLink label={request.email} url={`mailto:${request.email}`} a11y={`Email ${request.email}`} />
                ) : null}

                <ThemedText type="muted" style={styles.site}>
                  {request.tenant ? (
                    <>
                      <ThemedText style={styles.slug}>
                        {request.tenant.slug}.{SITE_DOMAIN}
                      </ThemedText>
                      {` · ${worksLabel(request.tenant.workCount)}`}
                    </>
                  ) : (
                    'No site'
                  )}
                </ThemedText>
                {request.siteShared ? (
                  <ThemedText type="muted" style={styles.site}>
                    Another writer shares this site — it stays.
                  </ThemedText>
                ) : null}

                <View style={styles.actions}>
                  <GlassButton
                    label="Delete account"
                    variant="danger"
                    onPress={() => confirmComplete(request)}
                    loading={busy}
                    disabled={isSelf || (busyId !== null && !busy)}
                    small
                  />
                  {isSelf ? (
                    <ThemedText type="muted" style={styles.self}>
                      This is your own request — another admin completes it.
                    </ThemedText>
                  ) : null}
                </View>
              </GlassCard>
            );
          })
        )}
      </Animated.View>
    </ScreenScroll>
  );
}

/** A tappable email line — opens Mail. */
function ContactLink({ label, url, a11y }: { label: string; url: string; a11y: string }) {
  const toast = useToast();
  return (
    <Pressable
      onPress={() => Linking.openURL(url).catch(() => toast.error("Couldn't open that on this phone."))}
      accessibilityRole="link"
      accessibilityLabel={a11y}
      style={({ pressed }) => [styles.contact, { opacity: pressed ? 0.6 : 1 }]}
    >
      <ThemedText type="link" style={styles.contactText}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stack: { gap: SPACE[4] },
  card: { gap: SPACE[3] },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: SPACE[3] },
  titleBlock: { flex: 1, gap: 2 },
  overdue: { fontFamily: FONTS.serifSemiBold },
  contact: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  contactText: { fontSize: 15, lineHeight: 20 },
  site: { fontSize: 15, lineHeight: 20 },
  slug: { fontFamily: FONTS.mono, fontSize: 14, lineHeight: 20 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: SPACE[2], flexWrap: 'wrap', marginTop: SPACE[1] },
  self: { flexShrink: 1, fontSize: 15, lineHeight: 20 },
});
