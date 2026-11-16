import { useRouter, type Href } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';

import { GlassButton } from '@/components/glass-button';
import { GlassCard } from '@/components/glass-card';
import { GlassHeader } from '@/components/glass-header';
import { GlassInput } from '@/components/glass-input';
import { ScreenScroll } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { FONTS, MOTION, SPACE } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';
import { FLEURON } from '@/lib/types';
import { useSession } from '@/src/SessionProvider';
import { useToast } from '@/src/ToastProvider';

interface FieldErrors {
  email?: string;
  password?: string;
}

/** Supabase's wording is for developers; readers of this screen are family. */
function friendly(message: string): string {
  if (/invalid login credentials/i.test(message)) {
    return "That email and password don't match. Check both and try again.";
  }
  if (/email not confirmed/i.test(message)) {
    return "Your email hasn't been confirmed yet — look for the invite in your inbox first.";
  }
  if (/rate limit|too many/i.test(message)) {
    return 'Too many tries in a row — wait a minute, then try again.';
  }
  if (/network|fetch/i.test(message)) {
    return "Couldn't reach darbha.info — check your connection and try again.";
  }
  return message;
}

/** The web studio's login form, in glass: email, password, one button, a way in for new writers. */
export function SignIn() {
  const { signIn } = useSession();
  const toast = useToast();
  const router = useRouter();
  const { colors } = useAppTheme();
  const reduceMotion = useReducedMotion();

  const passwordRef = useRef<TextInput>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (busy) return;
    const trimmed = email.trim();
    const next: FieldErrors = {};
    if (!trimmed) next.email = 'Enter the email you were invited with.';
    if (!password) next.password = 'Enter your password.';
    setFieldErrors(next);
    if (next.email || next.password) return;

    setBusy(true);
    setError(null);
    const message = await signIn(trimmed, password);
    if (message) {
      const shown = friendly(message);
      setError(shown);
      toast.error(shown);
      setBusy(false);
      return;
    }
    // The session change swaps this screen for the overview; the spinner
    // simply rides along until then.
    toast.success('Signed in — welcome back.');
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
      <ScreenScroll
        header={<GlassHeader eyebrow="Darbha" title="Darbha Studio" subtitle="Sign in to manage your writing." />}
      >
        <Animated.View
          entering={reduceMotion ? undefined : FadeInUp.duration(MOTION.slow)}
          style={styles.stack}
        >
          <GlassCard padded style={styles.card}>
            <GlassInput
              label="Email"
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                if (fieldErrors.email) setFieldErrors((e) => ({ ...e, email: undefined }));
              }}
              error={fieldErrors.email}
              autoComplete="email"
              textContentType="emailAddress"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => passwordRef.current?.focus()}
              editable={!busy}
            />
            <View style={styles.passwordWrap}>
              <GlassInput
                ref={passwordRef}
                label="Password"
                value={password}
                onChangeText={(v) => {
                  setPassword(v);
                  if (fieldErrors.password) setFieldErrors((e) => ({ ...e, password: undefined }));
                }}
                error={fieldErrors.password}
                secureTextEntry={!showPassword}
                autoComplete="password"
                textContentType="password"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="go"
                onSubmitEditing={() => void submit()}
                editable={!busy}
              />
              <Pressable
                onPress={() => setShowPassword((v) => !v)}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                hitSlop={8}
                style={({ pressed }) => [styles.reveal, { opacity: pressed ? 0.6 : 1 }]}
              >
                <ThemedText type="link" style={styles.revealText}>
                  {showPassword ? 'Hide' : 'Show'}
                </ThemedText>
              </Pressable>
            </View>

            {error ? (
              <View
                accessibilityRole="alert"
                accessibilityLiveRegion="assertive"
                style={[styles.errorBox, { borderColor: colors.danger, backgroundColor: `${colors.danger}14` }]}
              >
                <ThemedText color={colors.danger} style={styles.errorText}>
                  {error}
                </ThemedText>
              </View>
            ) : null}

            <GlassButton
              label={busy ? 'Signing in…' : 'Sign in'}
              onPress={() => void submit()}
              loading={busy}
              block
              accessibilityLabel="Sign in"
            />
          </GlassCard>

          <View style={styles.fleurons} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <ThemedText color={colors.accent} style={styles.fleuron}>
              {FLEURON} {FLEURON} {FLEURON}
            </ThemedText>
          </View>

          <View style={styles.footer}>
            <ThemedText type="muted" style={styles.center}>
              Not a writer yet?
            </ThemedText>
            <GlassButton
              label="Apply for your corner"
              variant="ghost"
              onPress={() => router.push('/apply' as Href)}
              style={{ alignSelf: 'center' }}
            />
          </View>
        </Animated.View>
      </ScreenScroll>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  stack: { gap: SPACE[4] },
  card: { gap: SPACE[4] },
  passwordWrap: { gap: 6 },
  reveal: { alignSelf: 'flex-end', minHeight: 32, justifyContent: 'center', paddingHorizontal: SPACE[1] },
  revealText: { fontFamily: FONTS.serifSemiBold, fontSize: 14, lineHeight: 20 },
  errorBox: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: SPACE[3],
    paddingVertical: SPACE[2],
  },
  errorText: { fontSize: 14, lineHeight: 20 },
  fleurons: { alignItems: 'center', marginTop: SPACE[2] },
  fleuron: { fontSize: 16, lineHeight: 22, letterSpacing: 6, opacity: 0.55 },
  footer: { alignItems: 'center', gap: SPACE[1] },
  center: { textAlign: 'center' },
});
