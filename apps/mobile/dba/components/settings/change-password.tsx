import * as Haptics from 'expo-haptics';
import { isAuthApiError } from '@supabase/supabase-js';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { GlassButton } from '@/components/glass-button';
import { GlassInput } from '@/components/glass-input';
import { ThemedText } from '@/components/themed-text';
import { SPACE } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';
import { getSupabase } from '@/lib/supabase';
import { useSession } from '@/src/SessionProvider';
import { useToast } from '@/src/ToastProvider';

interface FieldErrors {
  current?: string;
  next?: string;
  confirm?: string;
}

/**
 * Change password, folded into the Account card. Mirrors the website: the
 * current password is verified first (a phone left unlocked on the family
 * table shouldn't be enough to take over the login), then the new one is set.
 * Only a genuine credential failure blames the password — a rate limit or a
 * dropped connection says so instead.
 */
export function ChangePassword() {
  const { colors } = useAppTheme();
  const { session } = useSession();
  const toast = useToast();
  const email = session?.user.email ?? '';

  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);

  function reset() {
    setCurrent('');
    setNext('');
    setConfirm('');
    setErrors({});
  }

  async function submit() {
    const fieldErrors: FieldErrors = {};
    if (!current) fieldErrors.current = 'Enter your current password first.';
    if (next.length < 8) fieldErrors.next = 'Use at least 8 characters.';
    if (confirm !== next) fieldErrors.confirm = "Passwords don't match.";
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) return;

    setBusy(true);
    try {
      const supabase = getSupabase();
      const { error: verifyError } = await supabase.auth.signInWithPassword({ email, password: current });
      if (verifyError) {
        if (isAuthApiError(verifyError) && verifyError.code === 'invalid_credentials') {
          setErrors({ current: "That doesn't match your current password." });
        } else {
          toast.error("Couldn't verify your password right now — try again in a moment.");
        }
        return;
      }

      const { error } = await supabase.auth.updateUser({ password: next });
      if (error) {
        if (isAuthApiError(error) && (error.code === 'same_password' || error.code === 'weak_password')) {
          setErrors({ next: error.message });
        } else {
          toast.error(error.message);
        }
        return;
      }

      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      toast.success('Password changed');
      reset();
      setOpen(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't change your password — try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Change password"
        accessibilityState={{ expanded: false }}
        style={({ pressed }) => [styles.disclosure, { borderColor: colors.border, opacity: pressed ? 0.6 : 1 }]}
      >
        <ThemedText>Change password</ThemedText>
        <ThemedText color={colors.accent} style={styles.chevron} accessibilityElementsHidden>
          →
        </ThemedText>
      </Pressable>
    );
  }

  return (
    <View style={styles.form} accessibilityState={{ expanded: true }}>
      <ThemedText type="label">Change password</ThemedText>
      <GlassInput
        label="Current password"
        value={current}
        onChangeText={(v) => {
          setCurrent(v);
          if (errors.current) setErrors((e) => ({ ...e, current: undefined }));
        }}
        error={errors.current}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        autoCapitalize="none"
        returnKeyType="next"
        editable={!busy}
      />
      <GlassInput
        label="New password"
        value={next}
        onChangeText={(v) => {
          setNext(v);
          if (errors.next) setErrors((e) => ({ ...e, next: undefined }));
        }}
        error={errors.next}
        helper={errors.next ? undefined : 'At least 8 characters.'}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        autoCapitalize="none"
        returnKeyType="next"
        editable={!busy}
      />
      <GlassInput
        label="Confirm new password"
        value={confirm}
        onChangeText={(v) => {
          setConfirm(v);
          if (errors.confirm) setErrors((e) => ({ ...e, confirm: undefined }));
        }}
        error={errors.confirm}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        autoCapitalize="none"
        returnKeyType="done"
        onSubmitEditing={() => void submit()}
        editable={!busy}
      />
      <View style={styles.actions}>
        <GlassButton label="Change password" onPress={() => void submit()} loading={busy} />
        <GlassButton
          label="Cancel"
          variant="ghost"
          onPress={() => {
            reset();
            setOpen(false);
          }}
          disabled={busy}
        />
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
  form: { gap: SPACE[3], paddingTop: SPACE[2] },
  actions: { flexDirection: 'row', alignItems: 'center', gap: SPACE[2], flexWrap: 'wrap' },
});
