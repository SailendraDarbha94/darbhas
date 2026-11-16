import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';

import { Avatar } from '@/components/avatar';
import { EmptyState } from '@/components/empty-state';
import { GlassButton } from '@/components/glass-button';
import { GlassCard } from '@/components/glass-card';
import { GlassHeader } from '@/components/glass-header';
import { GlassInput } from '@/components/glass-input';
import { ScreenScroll } from '@/components/screen';
import { toastInviteOutcome } from '@/components/studio/invite-toast';
import { ThemeSwatches } from '@/components/studio/theme-swatches';
import { TagPill } from '@/components/tag-pill';
import { ThemedText } from '@/components/themed-text';
import { FONTS, MOTION, RADIUS, SPACE } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';
import { adminApi, isOffline, SITE_DOMAIN, tenantUrl } from '@/lib/api';
import { GENRE_GLYPHS, GENRE_LABELS, type Tenant, type TenantTheme, type ThemePreset } from '@/lib/types';
import { useSession } from '@/src/SessionProvider';
import { useToast } from '@/src/ToastProvider';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Admin: every site — visibility, theme preset (saved on tap) and inviting its writer. */
export default function SitesScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const toast = useToast();
  const reduceMotion = useReducedMotion();
  const { token, me, isAdmin, loading: sessionLoading, refreshMe } = useSession();

  const [tenants, setTenants] = useState<Tenant[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Each action is busy per site, so one slow request can't lock the rest.
  const [statusBusyId, setStatusBusyId] = useState<string | null>(null);
  const [themeBusy, setThemeBusy] = useState<{ id: string; preset: ThemePreset } | null>(null);
  const [invitingId, setInvitingId] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteError, setInviteError] = useState<string | undefined>();
  const [inviteBusyId, setInviteBusyId] = useState<string | null>(null);

  // First load (and whenever the signed-in admin changes). State is only set
  // from the promise callbacks, never synchronously in the effect body.
  useEffect(() => {
    if (!token || !isAdmin) return;
    let cancelled = false;
    adminApi.listAllTenants(token).then(
      (list) => {
        if (cancelled) return;
        setTenants(list);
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

  /** Pull-to-refresh and "Try again". A failed refresh keeps the list and toasts instead. */
  async function refresh() {
    if (!token || !isAdmin) return;
    setRefreshing(true);
    try {
      setTenants(await adminApi.listAllTenants(token));
      setError(null);
    } catch (e) {
      if (tenants) toast.error(describe(e, "Couldn't refresh the sites."));
      else setError(e);
    } finally {
      setRefreshing(false);
    }
  }

  function replaceTenant(saved: Tenant) {
    setTenants((prev) => prev?.map((t) => (t.id === saved.id ? saved : t)) ?? prev);
  }

  async function setTheme(tenant: Tenant, preset: ThemePreset) {
    if (!token) return;
    const theme: TenantTheme = { ...(tenant.theme as TenantTheme), preset };
    setThemeBusy({ id: tenant.id, preset });
    try {
      replaceTenant(await adminApi.updateTenant(token, tenant.id, { theme }));
      toast.success(`Theme set to ${preset} for ${tenant.displayName}`);
    } catch (e) {
      toast.error(describe(e, 'Could not change the theme — try again.'));
    } finally {
      setThemeBusy((cur) => (cur?.id === tenant.id ? null : cur));
    }
  }

  async function toggleStatus(tenant: Tenant) {
    if (!token) return;
    const next = tenant.status === 'active' ? 'hidden' : 'active';
    setStatusBusyId(tenant.id);
    try {
      replaceTenant(await adminApi.updateTenant(token, tenant.id, { status: next }));
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      toast.success(
        next === 'hidden'
          ? `${tenant.displayName} is now hidden from the gallery`
          : `${tenant.displayName} is visible again`,
      );
    } catch (e) {
      toast.error(describe(e, 'Could not change visibility — try again.'));
    } finally {
      setStatusBusyId((cur) => (cur === tenant.id ? null : cur));
    }
  }

  function openInvite(tenant: Tenant) {
    if (invitingId === tenant.id) {
      setInvitingId(null);
    } else {
      setInvitingId(tenant.id);
      setInviteEmail('');
      setInviteError(undefined);
    }
  }

  async function sendInvite(tenant: Tenant) {
    if (!token) return;
    const email = inviteEmail.trim();
    if (!EMAIL_RE.test(email)) {
      setInviteError("Enter the writer's email address.");
      return;
    }
    setInviteError(undefined);
    setInviteBusyId(tenant.id);
    try {
      const invite = await adminApi.inviteWriter(token, tenant.id, email);
      toastInviteOutcome(toast, email, invite);
      // Keep the form open when something needs a retry or a manual step, and
      // only ever close this site's form (another may be open by now).
      if ((invite.sent || invite.alreadyRegistered) && !invite.reason) {
        setInvitingId((cur) => (cur === tenant.id ? null : cur));
        setInviteEmail('');
      }
    } catch (e) {
      toast.error(describe(e, 'Could not send the invite — try again.'));
    } finally {
      setInviteBusyId((cur) => (cur === tenant.id ? null : cur));
    }
  }

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/studio'));
  const visibleCount = tenants?.filter((t) => t.status === 'active').length ?? 0;
  const header = (
    <GlassHeader
      title="Sites"
      subtitle={
        tenants
          ? `${tenants.length} ${tenants.length === 1 ? 'site' : 'sites'}, ${visibleCount} in the gallery`
          : undefined
      }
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
          title="Sign in to manage sites"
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
          body="Only the family admin manages every site. Your own page is under My Site in the Studio."
          actionLabel="Back to Studio"
          onAction={goBack}
        />
      </ScreenScroll>
    );
  }
  if (error && !tenants) {
    return (
      <ScreenScroll header={header} onRefresh={() => void refresh()} refreshing={refreshing}>
        <EmptyState
          title={isOffline(error) ? "You're offline" : "Couldn't load the sites"}
          body={describe(error, 'Something went wrong on our side.')}
          actionLabel="Try again"
          onAction={() => void refresh()}
          busy={refreshing}
        />
      </ScreenScroll>
    );
  }
  if (!tenants) {
    return (
      <ScreenScroll header={header}>
        <EmptyState title="Gathering the sites…" body="Every writer's page, visible or hidden." />
      </ScreenScroll>
    );
  }
  if (tenants.length === 0) {
    return (
      <ScreenScroll header={header} onRefresh={() => void refresh()} refreshing={refreshing}>
        <EmptyState
          title="No sites yet"
          body="Approve an application and its site appears here."
          actionLabel="Review applications"
          onAction={() => router.push('/studio/applications')}
        />
      </ScreenScroll>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenScroll header={header} onRefresh={() => void refresh()} refreshing={refreshing}>
        <Animated.View entering={reduceMotion ? undefined : FadeInUp.duration(MOTION.slow)} style={styles.stack}>
          {tenants.map((tenant) => {
            const theme = tenant.theme as TenantTheme;
            const active = tenant.status === 'active';
            const statusBusy = statusBusyId === tenant.id;
            const inviting = invitingId === tenant.id;
            const inviteBusy = inviteBusyId === tenant.id;
            return (
              <GlassCard key={tenant.id} padded style={styles.card}>
                <View style={styles.topRow}>
                  <Avatar uri={tenant.avatarUrl} glyph={GENRE_GLYPHS[tenant.genre]} size={44} />
                  <View style={styles.titleBlock}>
                    <ThemedText type="subtitle" numberOfLines={2}>
                      {tenant.displayName}
                    </ThemedText>
                    <TagPill label={GENRE_LABELS[tenant.genre]} />
                  </View>
                  <Pressable
                    onPress={() => void toggleStatus(tenant)}
                    disabled={statusBusy}
                    accessibilityRole="button"
                    accessibilityLabel={
                      active ? 'Visible in the gallery. Tap to hide this site.' : 'Hidden from the gallery. Tap to show this site.'
                    }
                    accessibilityState={{ busy: statusBusy, disabled: statusBusy }}
                    hitSlop={6}
                    style={({ pressed }) => [
                      styles.status,
                      {
                        backgroundColor: active ? `${colors.success}22` : colors.accentSoft,
                        borderColor: active ? `${colors.success}55` : colors.border,
                        opacity: statusBusy ? 0.55 : pressed ? 0.75 : 1,
                        transform: [{ scale: pressed && !statusBusy ? 0.96 : 1 }],
                      },
                    ]}
                  >
                    <ThemedText
                      style={[styles.statusText, { color: active ? colors.success : colors.muted }]}
                    >
                      {statusBusy ? 'Saving…' : active ? 'Visible' : 'Hidden'}
                    </ThemedText>
                  </Pressable>
                </View>

                <Pressable
                  onPress={() =>
                    Linking.openURL(tenantUrl(tenant.slug)).catch(() => toast.error("Couldn't open the site."))
                  }
                  accessibilityRole="link"
                  accessibilityLabel={`Open ${tenant.slug}.${SITE_DOMAIN}`}
                  style={({ pressed }) => [styles.slugRow, { opacity: pressed ? 0.6 : 1 }]}
                >
                  <ThemedText type="link" style={styles.slug}>
                    {tenant.slug}.{SITE_DOMAIN}
                  </ThemedText>
                  <ThemedText color={colors.accent} style={styles.slug} accessibilityElementsHidden importantForAccessibility="no">
                    ↗︎
                  </ThemedText>
                </Pressable>

                <View style={styles.themeRow}>
                  <ThemedText style={styles.fieldLabel}>Theme</ThemedText>
                  <ThemeSwatches
                    value={theme?.preset ?? 'ivory'}
                    onChange={(p) => void setTheme(tenant, p)}
                    busy={themeBusy?.id === tenant.id ? themeBusy.preset : null}
                    disabled={themeBusy?.id === tenant.id}
                    size={28}
                  />
                </View>

                <View style={[styles.inviteBlock, { borderTopColor: colors.border }]}>
                  <GlassButton
                    label={inviting ? 'Close' : 'Invite writer'}
                    variant={inviting ? 'ghost' : 'secondary'}
                    small
                    onPress={() => openInvite(tenant)}
                    accessibilityLabel={inviting ? 'Close the invite form' : `Invite the writer for ${tenant.displayName}`}
                    disabled={inviteBusy}
                  />
                  {inviting ? (
                    <View style={styles.inviteForm}>
                      <GlassInput
                        label="Writer's email"
                        value={inviteEmail}
                        onChangeText={(v) => {
                          setInviteEmail(v);
                          if (inviteError) setInviteError(undefined);
                        }}
                        error={inviteError}
                        placeholder="writer@example.com"
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoCorrect={false}
                        autoComplete="email"
                        textContentType="emailAddress"
                        returnKeyType="send"
                        onSubmitEditing={() => void sendInvite(tenant)}
                        autoFocus
                        editable={!inviteBusy}
                      />
                      <View style={styles.inviteActions}>
                        <GlassButton
                          label="Send invite"
                          onPress={() => void sendInvite(tenant)}
                          loading={inviteBusy}
                          small
                        />
                        <GlassButton
                          label="Cancel"
                          variant="ghost"
                          small
                          onPress={() => setInvitingId(null)}
                          disabled={inviteBusy}
                        />
                      </View>
                      <ThemedText type="muted" style={styles.helper}>
                        They get an email to set their own password, and the login is linked to {tenant.slug}.
                        {SITE_DOMAIN}.
                      </ThemedText>
                    </View>
                  ) : null}
                </View>
              </GlassCard>
            );
          })}
        </Animated.View>
      </ScreenScroll>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  stack: { gap: SPACE[4] },
  card: { gap: SPACE[3] },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACE[3] },
  titleBlock: { flex: 1, gap: 6 },
  status: {
    minHeight: 32,
    paddingHorizontal: SPACE[3],
    borderRadius: RADIUS.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusText: { fontFamily: FONTS.serifSemiBold, fontSize: 12, lineHeight: 16 },
  slugRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  slug: { fontSize: 15, lineHeight: 20 },
  themeRow: { gap: 4 },
  fieldLabel: { fontFamily: FONTS.serifSemiBold, fontSize: 14, lineHeight: 20 },
  inviteBlock: { gap: SPACE[3], paddingTop: SPACE[3], borderTopWidth: StyleSheet.hairlineWidth },
  inviteForm: { gap: SPACE[3] },
  inviteActions: { flexDirection: 'row', alignItems: 'center', gap: SPACE[2], flexWrap: 'wrap' },
  helper: { fontSize: 13, lineHeight: 18 },
});
