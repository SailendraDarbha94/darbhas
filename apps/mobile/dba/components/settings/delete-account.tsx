import * as Haptics from 'expo-haptics';
import { useFocusEffect } from 'expo-router';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';

import { GlassButton } from '@/components/glass-button';
import { ThemedText } from '@/components/themed-text';
import { SPACE } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';
import { adminApi, CONTACT_EMAIL, DELETE_ACCOUNT_URL, isOffline, SITE_DOMAIN } from '@/lib/api';
import { DELETION_GRACE_DAYS, formatDate, type Me } from '@/lib/types';
import { useSession } from '@/src/SessionProvider';
import { useToast } from '@/src/ToastProvider';

const DAY_MS = 24 * 60 * 60 * 1000;

const GRACE_COPY = `The family admin completes it within ${DELETION_GRACE_DAYS} days — until then you can change your mind here.`;
const ADMIN_COPY = "You're an admin: another admin completes this, and the last admin can't be deleted.";
const CHECKING_COPY = 'Checking what deleting would remove…';
const UNKNOWN_COPY =
  "Couldn't reach darbha.info to check what deleting would remove. Check your connection and try again.";
const NO_MAIL_COPY = `Couldn't open Mail on this phone — write to ${CONTACT_EMAIL} from the address you sign in with.`;

interface Pending {
  requestedAt: string;
  dueBy: string;
}

/** The API sends dueBy with its own answers; /tenants/me only carries the request date. */
function pendingFrom(requestedAt: string | null | undefined, dueBy?: string | null): Pending | null {
  if (!requestedAt) return null;
  return {
    requestedAt,
    dueBy: dueBy ?? new Date(new Date(requestedAt).getTime() + DELETION_GRACE_DAYS * DAY_MS).toISOString(),
  };
}

/** `site` goes with the account; `sharedSite` stays, because another writer shares it. */
function explanation(site: string | null, sharedSite: string | null): string {
  if (site) {
    return `Deleting your account removes your login, your site at ${site} with everything published on it, and the application you sent us. ${GRACE_COPY} Want to keep your writing? Copy it somewhere safe first.`;
  }
  const copy = `Deleting your account removes your login and the application you sent us. ${GRACE_COPY}`;
  return sharedSite ? `${copy} Your site at ${sharedSite} stays, because another writer shares it.` : copy;
}

/**
 * Toast text for a failed request or cancel. Offline doesn't promise that
 * nothing changed: the connection can drop after the call went through, so the
 * caller re-reads /tenants/me and the panel shows what the server has.
 */
function failure(e: unknown, fallback: string): string {
  return isOffline(e)
    ? "Couldn't reach darbha.info — check your connection and try again."
    : e instanceof Error
      ? e.message
      : fallback;
}

/**
 * Delete my account, folded into the Account card under Change password.
 * Request-based, as on the website: asking marks the account, the family
 * admin completes it within DELETION_GRACE_DAYS, and until then the writer can
 * take it back from here. While a request is pending the panel stays open, so
 * nobody forgets they asked. Against an API that predates deletion it points
 * to the email and the public page instead, as the website does.
 */
export function DeleteAccount() {
  const { colors } = useAppTheme();
  const { token, me, refreshMe } = useSession();
  const toast = useToast();

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  // True while the check started by opening the panel runs: until it finishes,
  // a missing `me` is still on its way, not a failure to reach darbha.info.
  const [firstCheck, setFirstCheck] = useState(false);
  // This phone's last answer from the API, pinned to the newest `me` when that
  // answer arrived: it covers the gap until /tenants/me is fetched again (or if
  // that refetch fails), and any newer `me` — from this screen or another — wins.
  const [answer, setAnswer] = useState<{ basis: Me | null; pending: Pending | null } | null>(null);
  // The `me` on screen, for pinning. Not the one a call started with: a
  // /tenants/me reply that lands mid-call predates the call's answer.
  const meRef = useRef(me);
  useLayoutEffect(() => {
    meRef.current = me;
  }, [me]);

  // Settings stays mounted between visits, so re-read on focus: a request made
  // or cancelled since (on the web, or another phone) shows up here.
  useFocusEffect(
    useCallback(() => {
      void refreshMe();
    }, [refreshMe]),
  );

  const pending = answer && answer.basis === me ? answer.pending : pendingFrom(me?.deletionRequestedAt);
  const siteName = me?.tenant ? `${me.tenant.slug}.${SITE_DOMAIN}` : null;
  // A site another writer shares outlives this account, so it isn't promised away.
  const site = me?.siteShared ? null : siteName;
  const sharedSite = me?.siteShared ? siteName : null;
  // An API that predates deletion doesn't send the field at all; then this
  // phone can't ask, and the panel says how to ask another way.
  const supported = me?.deletionRequestedAt !== undefined;

  async function request() {
    if (!token) return;
    setBusy(true);
    try {
      const result = await adminApi.requestDeletion(token);
      const next = pendingFrom(result.deletionRequestedAt, result.dueBy);
      setAnswer({ basis: meRef.current, pending: next });
      setOpen(false);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      toast.success(
        next ? `Deletion requested. You can cancel until ${formatDate(next.dueBy)}.` : 'Deletion requested.',
      );
      void refreshMe();
    } catch (e) {
      toast.error(failure(e, "Couldn't request deletion — try again."));
      void refreshMe();
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    if (!token) return;
    setBusy(true);
    try {
      await adminApi.cancelDeletion(token);
      setAnswer({ basis: meRef.current, pending: null });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      toast.success('Deletion request cancelled.');
      void refreshMe();
    } catch (e) {
      toast.error(failure(e, "Couldn't cancel the request — try again."));
      void refreshMe();
    } finally {
      setBusy(false);
    }
  }

  async function recheck(first = false) {
    setChecking(true);
    if (first) setFirstCheck(true);
    await refreshMe();
    setChecking(false);
    setFirstCheck(false);
  }

  function openLink(url: string, failed: string) {
    Linking.openURL(url).catch(() => toast.error(failed));
  }

  function openPanel() {
    setOpen(true);
    // On a cold start or a slow API `me` may not be here yet: look before
    // saying darbha.info couldn't be reached.
    if (!me && !checking) void recheck(true);
  }

  function confirmRequest() {
    Alert.alert(
      'Request account deletion?',
      `Your login${site ? `, your site at ${site}` : ''} and your application will be deleted within ${DELETION_GRACE_DAYS} days. You can cancel until then.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Request deletion', style: 'destructive', onPress: () => void request() },
      ],
    );
  }

  if (pending) {
    return (
      <View style={[styles.panel, { borderTopColor: colors.border }]}>
        <ThemedText type="label">Delete my account</ThemedText>
        <ThemedText style={styles.body} accessibilityLiveRegion="polite">
          Deletion requested on {formatDate(pending.requestedAt)}. Your account will be deleted by{' '}
          {formatDate(pending.dueBy)}.
        </ThemedText>
        {me?.role === 'admin' ? (
          <ThemedText type="muted" style={styles.body}>
            {ADMIN_COPY}
          </ThemedText>
        ) : null}
        <GlassButton
          label="Cancel deletion request"
          variant="secondary"
          onPress={() => void cancel()}
          loading={busy}
          style={styles.button}
        />
      </View>
    );
  }

  if (!open) {
    return (
      <Pressable
        onPress={openPanel}
        accessibilityRole="button"
        accessibilityLabel="Delete my account"
        accessibilityState={{ expanded: false }}
        style={({ pressed }) => [styles.disclosure, { borderColor: colors.border, opacity: pressed ? 0.6 : 1 }]}
      >
        <ThemedText>Delete my account</ThemedText>
        <ThemedText color={colors.accent} style={styles.chevron} accessibilityElementsHidden>
          →
        </ThemedText>
      </Pressable>
    );
  }

  return (
    <View style={[styles.panel, { borderTopColor: colors.border }]} accessibilityState={{ expanded: true }}>
      <ThemedText type="label">Delete my account</ThemedText>
      {me && !supported ? (
        <>
          <ThemedText type="muted" style={styles.body}>
            {"Deleting your account from here isn't available yet. To ask for it now, write to "}
            <ThemedText
              type="link"
              style={styles.body}
              onPress={() => openLink(`mailto:${CONTACT_EMAIL}`, NO_MAIL_COPY)}
              accessibilityRole="link"
              accessibilityLabel={`Email ${CONTACT_EMAIL}`}
            >
              {CONTACT_EMAIL}
            </ThemedText>
            {' from the address you sign in with.'}
          </ThemedText>
          <Pressable
            onPress={() => openLink(DELETE_ACCOUNT_URL, "Couldn't open that link on this phone.")}
            accessibilityRole="link"
            accessibilityLabel="Other ways to delete your account"
            style={({ pressed }) => [styles.link, { opacity: pressed ? 0.6 : 1 }]}
          >
            <ThemedText type="link" style={styles.body}>
              Other ways to delete your account ↗︎
            </ThemedText>
          </Pressable>
        </>
      ) : me ? (
        <>
          <ThemedText type="muted" style={styles.body}>
            {explanation(site, sharedSite)}
          </ThemedText>
          {me.role === 'admin' ? (
            <ThemedText type="muted" style={styles.body}>
              {ADMIN_COPY}
            </ThemedText>
          ) : null}
        </>
      ) : (
        <ThemedText type="muted" style={styles.body} accessibilityLiveRegion="polite">
          {firstCheck ? CHECKING_COPY : UNKNOWN_COPY}
        </ThemedText>
      )}
      <View style={styles.actions}>
        {supported ? (
          <GlassButton label="Request deletion" variant="danger" onPress={confirmRequest} loading={busy} />
        ) : me || firstCheck ? null : (
          <GlassButton label="Try again" variant="secondary" onPress={() => void recheck()} loading={checking} />
        )}
        <GlassButton label="Cancel" variant="ghost" onPress={() => setOpen(false)} disabled={busy} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  disclosure: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACE[2],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  chevron: { fontSize: 18, lineHeight: 24 },
  panel: { gap: SPACE[3], paddingTop: SPACE[3], borderTopWidth: StyleSheet.hairlineWidth },
  body: { fontSize: 15, lineHeight: 22 },
  link: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: SPACE[2], flexWrap: 'wrap' },
  button: { alignSelf: 'flex-start' },
});
