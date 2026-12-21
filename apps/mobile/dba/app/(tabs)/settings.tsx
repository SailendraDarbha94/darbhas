import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';

import { GlassButton } from '@/components/glass-button';
import { GlassCard } from '@/components/glass-card';
import { GlassHeader } from '@/components/glass-header';
import { ScreenScroll } from '@/components/screen';
import { TabSafeArea } from '@/components/tab-stack';
import { Segmented } from '@/components/segmented';
import { ChangePassword } from '@/components/settings/change-password';
import { DeleteAccount } from '@/components/settings/delete-account';
import { AccentSwatches } from '@/components/studio/accent-swatches';
import { ThemedText } from '@/components/themed-text';
import { FONTS, MOTION, SPACE } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';
import { PRIVACY_URL, SITE_DOMAIN, SITE_URL, SUPPORT_URL, TERMS_URL } from '@/lib/api';
import type { Appearance } from '@/lib/prefs';
import { FLEURON } from '@/lib/types';
import { usePreferences } from '@/src/PreferencesProvider';
import { useSession } from '@/src/SessionProvider';
import { useToast } from '@/src/ToastProvider';

// app.json is the one source of truth for the version; Metro resolves .json requires.
const APP_VERSION: string = require('../../app.json').expo.version;

/** Settings: how the app looks, who's signed in, and where the small print lives. */
export default function SettingsScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const toast = useToast();
  const reduceMotion = useReducedMotion();
  const { appearance, setAppearance, accent, setAccent, hiddenWriters, showWriter } = usePreferences();
  const { configured, session, signOut } = useSession();
  const [signingOut, setSigningOut] = useState(false);

  async function doSignOut() {
    setSigningOut(true);
    try {
      await signOut();
      toast.success('Signed out.');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't sign out — try again.");
    } finally {
      setSigningOut(false);
    }
  }

  function confirmSignOut() {
    Alert.alert('Sign out?', 'You can sign back in from the Studio tab whenever you like.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => void doSignOut() },
    ]);
  }

  function open(url: string) {
    Linking.openURL(url).catch(() => toast.error("Couldn't open that link on this phone."));
  }

  return (
    <TabSafeArea>
      <ScreenScroll header={<GlassHeader title="Settings" eyebrow="Darbha" />}>
        <Animated.View entering={reduceMotion ? undefined : FadeInUp.duration(MOTION.slow)} style={styles.stack}>
          {/* ---- Appearance ---- */}
          <GlassCard padded style={styles.card}>
            <ThemedText type="label">Appearance</ThemedText>
            <Segmented<Appearance>
              options={[
                { value: 'system', label: 'System' },
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
              ]}
              value={appearance}
              onChange={setAppearance}
              accessibilityLabel="Light or dark appearance"
            />
            <View style={styles.field}>
              <ThemedText style={styles.fieldLabel}>Accent</ThemedText>
              <AccentSwatches value={accent} onChange={setAccent} />
            </View>
            <ThemedText type="muted">Writers&apos; pages keep their own colours.</ThemedText>
          </GlassCard>

          {/* ---- Hidden writers: only once the reader has hidden someone ---- */}
          {hiddenWriters.length > 0 ? (
            <GlassCard padded style={styles.card}>
              <ThemedText type="label">Hidden writers</ThemedText>
              <ThemedText type="muted">
                Their writing stays out of your feed and the Writers list on this phone. Nobody is told.
              </ThemedText>
              <View>
                {hiddenWriters.map((writer) => (
                  <View key={writer.slug} style={[styles.hiddenRow, { borderTopColor: colors.border }]}>
                    <ThemedText style={styles.hiddenName} numberOfLines={2}>
                      {writer.name}
                    </ThemedText>
                    <GlassButton
                      label="Show again"
                      variant="secondary"
                      small
                      onPress={() => {
                        showWriter(writer.slug);
                        toast.success(`${writer.name} is back in your feed.`);
                      }}
                      accessibilityLabel={`Show ${writer.name} again`}
                    />
                  </View>
                ))}
              </View>
            </GlassCard>
          ) : null}

          {/* ---- Account ---- */}
          <GlassCard padded style={styles.card}>
            <ThemedText type="label">Account</ThemedText>
            {!configured ? (
              <ThemedText type="muted">Sign-in isn&apos;t configured in this build.</ThemedText>
            ) : session ? (
              <>
                <ThemedText type="muted">
                  Signed in as{' '}
                  <ThemedText style={styles.email} color={colors.text}>
                    {session.user.email ?? 'a writer'}
                  </ThemedText>
                </ThemedText>
                <ChangePassword />
                <DeleteAccount />
                <GlassButton
                  label="Sign out"
                  variant="danger"
                  onPress={confirmSignOut}
                  loading={signingOut}
                  style={styles.signOut}
                />
              </>
            ) : (
              <>
                <ThemedText type="muted">Writers sign in from the Studio tab.</ThemedText>
                <GlassButton label="Go to Studio" variant="ghost" onPress={() => router.push('/studio')} />
              </>
            )}
          </GlassCard>

          {/* ---- About ---- */}
          <GlassCard padded style={styles.card}>
            <ThemedText type="label">About</ThemedText>
            <ThemedText>Darbha — a legacy of writers, travellers &amp; narrators.</ThemedText>
            <View>
              <LinkRow label={SITE_DOMAIN} onPress={() => open(SITE_URL)} a11y={`Open ${SITE_DOMAIN} in the browser`} />
              <LinkRow label="Help & support" onPress={() => open(SUPPORT_URL)} />
              <LinkRow label="Privacy policy" onPress={() => open(PRIVACY_URL)} />
              <LinkRow label="Terms & conditions" onPress={() => open(TERMS_URL)} />
            </View>
          </GlassCard>

          <View style={styles.colophon}>
            <ThemedText color={colors.accent} style={styles.fleurons} accessibilityElementsHidden importantForAccessibility="no">
              {FLEURON} {FLEURON} {FLEURON}
            </ThemedText>
            <ThemedText type="muted" style={styles.version}>
              Darbha for iPhone and Android · version {APP_VERSION}
            </ThemedText>
          </View>
        </Animated.View>
      </ScreenScroll>
    </TabSafeArea>
  );
}

/** A full-width row that opens a web page — label left, arrow right, hairline above. */
function LinkRow({ label, onPress, a11y }: { label: string; onPress: () => void; a11y?: string }) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={a11y ?? label}
      style={({ pressed }) => [styles.linkRow, { borderTopColor: colors.border, opacity: pressed ? 0.6 : 1 }]}
    >
      <ThemedText>{label}</ThemedText>
      <ThemedText color={colors.accent} style={styles.arrow} accessibilityElementsHidden importantForAccessibility="no">
        ↗︎
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stack: { gap: SPACE[4] },
  card: { gap: SPACE[4] },
  field: { gap: SPACE[2] },
  fieldLabel: { fontFamily: FONTS.serifSemiBold, fontSize: 14, lineHeight: 20 },
  email: { fontFamily: FONTS.serifSemiBold, fontSize: 14, lineHeight: 20 },
  signOut: { alignSelf: 'flex-start' },
  linkRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE[3],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  arrow: { fontSize: 18, lineHeight: 24 },
  hiddenRow: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE[3],
    paddingVertical: SPACE[2],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  hiddenName: { flex: 1 },
  colophon: { alignItems: 'center', gap: SPACE[2], paddingTop: SPACE[4] },
  fleurons: { fontSize: 16, lineHeight: 22, letterSpacing: 6, opacity: 0.55 },
  version: { fontSize: 13, lineHeight: 18, textAlign: 'center' },
});
