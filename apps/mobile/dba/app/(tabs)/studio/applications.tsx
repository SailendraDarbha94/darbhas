import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';

import { EmptyState } from '@/components/empty-state';
import { GlassButton } from '@/components/glass-button';
import { GlassCard } from '@/components/glass-card';
import { GlassHeader } from '@/components/glass-header';
import { ScreenScroll } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { toastInviteOutcome } from '@/components/studio/invite-toast';
import { TagPill } from '@/components/tag-pill';
import { ThemedText } from '@/components/themed-text';
import { FONTS, MOTION, SPACE } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';
import { adminApi, isOffline, SITE_DOMAIN, tenantUrl } from '@/lib/api';
import { formatDate, GENRE_LABELS, type Application, type ApplicationStatus } from '@/lib/types';
import { useSession } from '@/src/SessionProvider';
import { useToast } from '@/src/ToastProvider';

type Filter = 'pending' | 'all';

const STATUS_LABEL: Record<ApplicationStatus, string> = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
};

/** Admin: review requests for a darbha.info site — approve (creates the site and invites the writer) or reject. */
export default function ApplicationsScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const toast = useToast();
  const reduceMotion = useReducedMotion();
  const { token, me, isAdmin, loading: sessionLoading, refreshMe } = useSession();

  const [apps, setApps] = useState<Application[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('pending');

  // First load (and whenever the signed-in admin changes). State is only set
  // from the promise callbacks, never synchronously in the effect body.
  useEffect(() => {
    if (!token || !isAdmin) return;
    let cancelled = false;
    adminApi.listApplications(token).then(
      (list) => {
        if (cancelled) return;
        setApps(list);
        setError(null);
      },
      (e: unknown) => {
        if (!cancelled) setError(e);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [token, isAdmin]);

  function describe(e: unknown, fallback: string) {
    return isOffline(e)
      ? "Couldn't reach darbha.info — check your connection and try again."
      : e instanceof Error
        ? e.message
        : fallback;
  }

  /** Pull-to-refresh, "Try again", and after a decision. A failed refresh keeps the list and toasts. */
  async function refresh(spinner = true) {
    if (!token || !isAdmin) return;
    if (spinner) setRefreshing(true);
    try {
      setApps(await adminApi.listApplications(token));
      setError(null);
    } catch (e) {
      if (apps) toast.error(describe(e, "Couldn't refresh applications."));
      else setError(e);
    } finally {
      if (spinner) setRefreshing(false);
    }
  }

  async function review(app: Application, status: 'approved' | 'rejected') {
    if (!token) return;
    setBusyId(app.id);
    try {
      const result = await adminApi.reviewApplication(token, app.id, status);
      if (status === 'approved') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        toast.success(`Approved — ${app.requestedSlug}.${SITE_DOMAIN} is live`, {
          label: 'Open →',
          onPress: () => void Linking.openURL(tenantUrl(app.requestedSlug)),
        });
        if (result.invite) {
          toastInviteOutcome(toast, app.email, result.invite, { siteCreated: true });
        }
      } else {
        toast.success(`Rejected ${app.firstName} ${app.lastName}'s application`);
      }
      await refresh(false);
    } catch (e) {
      toast.error(
        isOffline(e)
          ? "Couldn't reach darbha.info — nothing was changed. Try again when you're back online."
          : e instanceof Error
            ? e.message
            : 'Failed to review — try again.',
      );
    } finally {
      setBusyId(null);
    }
  }

  function confirmApprove(app: Application) {
    Alert.alert(
      'Approve and create the site?',
      `This makes ${app.requestedSlug}.${SITE_DOMAIN} live and emails ${app.email} an invite to set their password.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Approve', onPress: () => void review(app, 'approved') },
      ],
    );
  }

  function confirmReject(app: Application) {
    Alert.alert(
      'Reject this application?',
      `${app.firstName} ${app.lastName} asked for ${app.requestedSlug}.${SITE_DOMAIN}. This can't be undone from the app.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Reject', style: 'destructive', onPress: () => void review(app, 'rejected') },
      ],
    );
  }

  const pendingCount = apps?.filter((a) => a.status === 'pending').length ?? 0;
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/studio'));
  const header = (
    <GlassHeader
      title="Applications"
      subtitle={apps ? (pendingCount ? `${pendingCount} waiting for you` : 'Nothing waiting') : undefined}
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
          title="Sign in to review applications"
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
          body="Applications are reviewed by the family admin. Your own site and works are in the Studio."
          actionLabel="Back to Studio"
          onAction={goBack}
        />
      </ScreenScroll>
    );
  }
  if (error && !apps) {
    return (
      <ScreenScroll header={header} onRefresh={() => void refresh()} refreshing={refreshing}>
        <EmptyState
          title={isOffline(error) ? "You're offline" : "Couldn't load applications"}
          body={describe(error, 'Something went wrong on our side.')}
          actionLabel="Try again"
          onAction={() => void refresh()}
          busy={refreshing}
        />
      </ScreenScroll>
    );
  }
  if (!apps) {
    return (
      <ScreenScroll header={header}>
        <EmptyState title="Fetching applications…" body="Everyone who has asked for a darbha.info page." />
      </ScreenScroll>
    );
  }

  const visible = filter === 'pending' ? apps.filter((a) => a.status === 'pending') : apps;

  return (
    <ScreenScroll header={header} onRefresh={() => void refresh()} refreshing={refreshing}>
      <Animated.View entering={reduceMotion ? undefined : FadeInUp.duration(MOTION.slow)} style={styles.stack}>
        <Segmented<Filter>
          options={[
            { value: 'pending', label: pendingCount ? `Pending (${pendingCount})` : 'Pending' },
            { value: 'all', label: `All (${apps.length})` },
          ]}
          value={filter}
          onChange={setFilter}
          accessibilityLabel="Which applications to show"
        />

        {apps.length === 0 ? (
          <EmptyState
            title="No applications yet"
            body="When someone applies for a darbha.info page from the website, it lands here."
          />
        ) : visible.length === 0 ? (
          <EmptyState
            title="Nothing pending"
            body="Every application has been answered. Switch to All to see past decisions."
            actionLabel="Show all"
            onAction={() => setFilter('all')}
          />
        ) : (
          visible.map((app) => {
            const busy = busyId === app.id;
            const statusTone =
              app.status === 'approved'
                ? colors.success
                : app.status === 'rejected'
                  ? colors.danger
                  : colors.accent;
            return (
              <GlassCard key={app.id} padded style={styles.card}>
                <View style={styles.topRow}>
                  <View style={styles.titleBlock}>
                    <ThemedText type="subtitle">
                      {app.firstName} {app.lastName}
                    </ThemedText>
                    <ThemedText type="muted">Applied {formatDate(app.createdAt)}</ThemedText>
                  </View>
                  <TagPill label={STATUS_LABEL[app.status]} accent={statusTone} solid={app.status === 'pending'} />
                </View>

                <View style={styles.contacts}>
                  <ContactLink label={app.email} url={`mailto:${app.email}`} a11y={`Email ${app.email}`} />
                  {app.phone ? (
                    <ContactLink
                      label={app.phone}
                      url={`tel:${app.phone.replace(/[^\d+]/g, '')}`}
                      a11y={`Call ${app.phone}`}
                    />
                  ) : null}
                </View>

                <View style={styles.wantsRow}>
                  <TagPill label={GENRE_LABELS[app.genre]} />
                  <ThemedText type="muted" style={styles.wants}>
                    wants{' '}
                    <ThemedText style={styles.slug}>
                      {app.requestedSlug}.{SITE_DOMAIN}
                    </ThemedText>
                  </ThemedText>
                </View>

                {app.message ? <ThemedText type="muted" style={styles.message}>{app.message}</ThemedText> : null}

                {app.status === 'pending' ? (
                  <View style={styles.actions}>
                    <GlassButton
                      label="Approve & create site"
                      onPress={() => confirmApprove(app)}
                      loading={busy}
                      disabled={busyId !== null && !busy}
                      small
                    />
                    <GlassButton
                      label="Reject"
                      variant="danger"
                      onPress={() => confirmReject(app)}
                      disabled={busyId !== null}
                      small
                    />
                  </View>
                ) : null}
              </GlassCard>
            );
          })
        )}
      </Animated.View>
    </ScreenScroll>
  );
}

/** A tappable email or phone line — opens Mail or the dialler. */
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
  contacts: { gap: 0 },
  contact: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  contactText: { fontSize: 15, lineHeight: 20 },
  wantsRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE[3], flexWrap: 'wrap' },
  wants: { fontSize: 15, lineHeight: 20 },
  slug: { fontFamily: FONTS.mono, fontSize: 14, lineHeight: 20 },
  message: { fontSize: 15, lineHeight: 22 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: SPACE[2], flexWrap: 'wrap', marginTop: SPACE[1] },
});
