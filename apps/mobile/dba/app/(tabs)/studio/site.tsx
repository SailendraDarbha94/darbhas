import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';

import { Avatar } from '@/components/avatar';
import { EmptyState } from '@/components/empty-state';
import { GlassHeader } from '@/components/glass-header';
import { ScreenScroll } from '@/components/screen';
import { SiteEditor } from '@/components/studio/site-editor';
import { ThemedText } from '@/components/themed-text';
import { FONTS, MOTION, RADIUS, SPACE } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';
import { adminApi, isOffline, SITE_DOMAIN } from '@/lib/api';
import { GENRE_GLYPHS, type Tenant } from '@/lib/types';
import { useSession } from '@/src/SessionProvider';

/**
 * My Site. A writer edits their own site; the family admin picks any site to
 * curate (Baburao's memorial page, mostly) and edits that one.
 */
export default function MySiteScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const reduceMotion = useReducedMotion();
  const { token, me, isAdmin, loading: sessionLoading, refreshMe } = useSession();

  // Admins only: every site, for the picker.
  const [tenants, setTenants] = useState<Tenant[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [listError, setListError] = useState<unknown>(null);
  const [refreshing, setRefreshing] = useState(false);

  // `me` is null while loading *and* when the API is down; after a few
  // seconds we stop pretending and offer a retry. Keyed by token so a fresh
  // sign-in starts patient again.
  const [slowFor, setSlowFor] = useState<string | null>(null);
  const slow = slowFor === token;
  useEffect(() => {
    if (!token || me) return;
    const t = setTimeout(() => setSlowFor(token), 6000);
    return () => clearTimeout(t);
  }, [token, me]);

  // First load (and whenever the signed-in admin changes). State is only set
  // from the promise callbacks, never synchronously in the effect body.
  useEffect(() => {
    if (!token || !isAdmin) return;
    let cancelled = false;
    adminApi.listAllTenants(token).then(
      (list) => {
        if (cancelled) return;
        setTenants(list);
        setListError(null);
        setSelectedId((prev) => (prev && list.some((t) => t.id === prev) ? prev : (list[0]?.id ?? null)));
      },
      (e: unknown) => {
        if (!cancelled) setListError(e);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [token, isAdmin]);

  /** Pull-to-refresh and "Try again" for the admin picker. */
  const refreshTenants = useCallback(async () => {
    if (!token || !isAdmin) return;
    setRefreshing(true);
    try {
      const list = await adminApi.listAllTenants(token);
      setTenants(list);
      setListError(null);
      setSelectedId((prev) => (prev && list.some((t) => t.id === prev) ? prev : (list[0]?.id ?? null)));
    } catch (e) {
      setListError(e);
    } finally {
      setRefreshing(false);
    }
  }, [token, isAdmin]);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/studio'));
  const toStudio = () => router.replace('/studio');

  const header = (
    <GlassHeader
      title={isAdmin ? 'Site profiles' : 'My Site'}
      subtitle={
        isAdmin
          ? 'Curate any writer’s page'
          : me?.tenant
            ? `${me.tenant.slug}.${SITE_DOMAIN}`
            : undefined
      }
      onBack={goBack}
    />
  );

  // ---- gates: session, role, data ----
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
          title="Sign in to edit a site"
          body="Writers and the family admin sign in from the Studio tab."
          actionLabel="Go to Studio"
          onAction={toStudio}
        />
      </ScreenScroll>
    );
  }
  if (!me) {
    return (
      <ScreenScroll header={header} onRefresh={() => void refreshMe()} refreshing={false}>
        <EmptyState
          title={slow ? 'Taking longer than usual' : 'Finding your site…'}
          body={
            slow
              ? "Couldn't reach darbha.info to load your studio profile. Check your connection, then try again."
              : 'Loading your studio profile from darbha.info.'
          }
          actionLabel={slow ? 'Try again' : undefined}
          onAction={slow ? () => void refreshMe() : undefined}
        />
      </ScreenScroll>
    );
  }

  // ---- writers: their own site, no picker ----
  if (!isAdmin) {
    if (!me.tenant) {
      return (
        <ScreenScroll header={header} onRefresh={() => void refreshMe()} refreshing={false}>
          <EmptyState
            title="No site linked yet"
            body="Your account isn't linked to a site yet. Ask the family admin to connect your login to your subdomain, then this page becomes your editor."
            actionLabel="Check again"
            onAction={() => void refreshMe()}
          />
        </ScreenScroll>
      );
    }
    return (
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScreenScroll header={header}>
          <Animated.View entering={reduceMotion ? undefined : FadeInUp.duration(MOTION.slow)}>
            <SiteEditor key={me.tenant.id} tenant={me.tenant} token={token} onSaved={() => void refreshMe()} />
          </Animated.View>
        </ScreenScroll>
      </KeyboardAvoidingView>
    );
  }

  // ---- admins: pick a site, then edit it ----
  if (listError && !tenants) {
    const offline = isOffline(listError);
    return (
      <ScreenScroll header={header} onRefresh={() => void refreshTenants()} refreshing={refreshing}>
        <EmptyState
          title={offline ? "You're offline" : "Couldn't load the sites"}
          body={
            offline
              ? "Couldn't reach darbha.info — check your connection and try again."
              : listError instanceof Error
                ? listError.message
                : 'Something went wrong on our side.'
          }
          actionLabel="Try again"
          onAction={() => void refreshTenants()}
          busy={refreshing}
        />
      </ScreenScroll>
    );
  }
  if (!tenants) {
    return (
      <ScreenScroll header={header}>
        <EmptyState title="Gathering the sites…" body="Every writer's page, so you can pick one to edit." />
      </ScreenScroll>
    );
  }
  if (tenants.length === 0) {
    return (
      <ScreenScroll header={header} onRefresh={() => void refreshTenants()} refreshing={refreshing}>
        <EmptyState
          title="No sites yet"
          body="Approve an application and its site appears here, ready to curate."
          actionLabel="Review applications"
          onAction={() => router.push('/studio/applications')}
        />
      </ScreenScroll>
    );
  }

  const selected = tenants.find((t) => t.id === selectedId) ?? tenants[0];

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenScroll header={header} onRefresh={() => void refreshTenants()} refreshing={refreshing}>
        <Animated.View entering={reduceMotion ? undefined : FadeInUp.duration(MOTION.slow)} style={styles.stack}>
          <View style={styles.pickerHead}>
            <ThemedText type="label">Editing</ThemedText>
            <ThemedText type="muted">
              {selected.slug}.{SITE_DOMAIN}
            </ThemedText>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.picker}
            style={styles.pickerScroll}
            accessibilityRole="radiogroup"
            accessibilityLabel="Site to edit"
          >
            {tenants.map((t) => {
              const active = t.id === selected.id;
              return (
                <Pressable
                  key={t.id}
                  onPress={() => setSelectedId(t.id)}
                  accessibilityRole="radio"
                  accessibilityLabel={`${t.displayName}, ${t.slug}.${SITE_DOMAIN}`}
                  accessibilityState={{ checked: active }}
                  style={({ pressed }) => [
                    styles.chip,
                    {
                      backgroundColor: active ? colors.accentSoft : 'transparent',
                      borderColor: active ? colors.accent : colors.border,
                      transform: [{ scale: pressed ? 0.97 : 1 }],
                    },
                  ]}
                >
                  <Avatar uri={t.avatarUrl} glyph={GENRE_GLYPHS[t.genre]} size={28} />
                  <ThemedText
                    numberOfLines={1}
                    style={[
                      styles.chipText,
                      { color: active ? colors.accent : colors.text },
                      active && { fontFamily: FONTS.serifSemiBold },
                    ]}
                  >
                    {t.displayName}
                  </ThemedText>
                </Pressable>
              );
            })}
          </ScrollView>

          <SiteEditor
            key={selected.id}
            tenant={selected}
            token={token}
            onSaved={(saved) => setTenants((prev) => prev?.map((t) => (t.id === saved.id ? saved : t)) ?? prev)}
          />
        </Animated.View>
      </ScreenScroll>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  stack: { gap: SPACE[4] },
  pickerHead: { gap: 2 },
  // Bleed the chip strip to the screen edge so the last chip peeks in.
  pickerScroll: { marginHorizontal: -SPACE[5] },
  picker: { paddingHorizontal: SPACE[5], gap: SPACE[2] },
  chip: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
    paddingLeft: SPACE[2],
    paddingRight: SPACE[4],
    borderRadius: RADIUS.pill,
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: 240,
  },
  chipText: { fontSize: 15, lineHeight: 20, flexShrink: 1 },
});
