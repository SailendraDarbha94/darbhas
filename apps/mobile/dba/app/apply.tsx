import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';

import { GlassButton } from '@/components/glass-button';
import { GlassCard } from '@/components/glass-card';
import { GlassHeader } from '@/components/glass-header';
import { GlassInput } from '@/components/glass-input';
import { ScreenScroll } from '@/components/screen';
import { TagPill } from '@/components/tag-pill';
import { ThemedText } from '@/components/themed-text';
import { FONTS, SPACE } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';
import { ApiError, PRIVACY_URL, SITE_DOMAIN, submitApplication } from '@/lib/api';
import { GENRE_LABELS, SLUG_REGEX, WORK_TYPES, type WorkType } from '@/lib/types';
import { useToast } from '@/src/ToastProvider';

/** Same rules as the website's form: 7–20 digits; spaces, dashes, brackets and a leading + are fine. */
const PHONE_REGEX = /^(?=(?:[^0-9]*[0-9]){7})\+?[0-9()\-][0-9()\s\-]{5,18}[0-9()\-]$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface Fields {
  firstName: string;
  lastName: string;
  requestedSlug: string;
  email: string;
  phone: string;
  genre: WorkType;
  message: string;
}

type Errors = Partial<Record<keyof Fields, string>>;

function validate(f: Fields): Errors {
  const errors: Errors = {};
  if (!f.firstName.trim()) errors.firstName = 'Your first name, please.';
  if (!f.lastName.trim()) errors.lastName = 'Your last name, please.';
  if (!f.requestedSlug) errors.requestedSlug = 'Pick the name for your subdomain.';
  else if (!SLUG_REGEX.test(f.requestedSlug))
    errors.requestedSlug = 'Lowercase letters, digits and hyphens; starts with a letter, 2–31 characters.';
  if (!f.email.trim()) errors.email = 'We need an email to send your invitation to.';
  else if (!EMAIL_REGEX.test(f.email.trim())) errors.email = 'That doesn’t look like an email address.';
  if (!f.phone.trim()) errors.phone = 'A phone number, so someone can reach you.';
  else if (!PHONE_REGEX.test(f.phone.trim())) errors.phone = '7–20 digits; spaces, dashes and a leading + are fine.';
  return errors;
}

/** The apply-for-a-subdomain form, as a modal: the website's fields, rules and copy. */
export default function ApplyScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const toast = useToast();

  const [fields, setFields] = useState<Fields>({
    firstName: '',
    lastName: 'Darbha',
    requestedSlug: '',
    email: '',
    phone: '',
    genre: 'poem',
    message: '',
  });
  const [errors, setErrors] = useState<Errors>({});
  const [state, setState] = useState<'idle' | 'submitting' | 'done'>('idle');
  const [submitError, setSubmitError] = useState<string | null>(null);

  const set = <K extends keyof Fields>(key: K, value: Fields[K]) => {
    setFields((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
    if (submitError) setSubmitError(null);
  };

  const close = () => (router.canGoBack() ? router.back() : router.navigate('/writers' as Href));

  const submit = async () => {
    const next = validate(fields);
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    setSubmitError(null);
    setState('submitting');
    try {
      await submitApplication({
        firstName: fields.firstName.trim(),
        lastName: fields.lastName.trim(),
        requestedSlug: fields.requestedSlug.toLowerCase().trim(),
        email: fields.email.trim(),
        phone: fields.phone.trim(),
        genre: fields.genre,
        message: fields.message.trim() || undefined,
      });
      setState('done');
    } catch (e) {
      setState('idle');
      setSubmitError(e instanceof ApiError ? e.message : 'Something went wrong — please try again.');
    }
  };

  const header = (
    <GlassHeader
        insetTop={Platform.OS === 'ios' ? SPACE[2] : undefined}
      eyebrow={`yourname.${SITE_DOMAIN}`}
      title="Apply for a subdomain"
      right={
        <Pressable
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={8}
          style={({ pressed }) => [styles.close, { opacity: pressed ? 0.6 : 1 }]}
        >
          <ThemedText style={styles.closeGlyph}>×</ThemedText>
        </Pressable>
      }
    />
  );

  if (state === 'done') {
    const live = `${fields.requestedSlug.toLowerCase().trim() || 'yourname'}.${SITE_DOMAIN}`;
    return (
      <ScreenScroll header={header}>
        <GlassCard padded style={styles.panel} accessibilityLiveRegion="polite" accessibilityRole="alert">
          <ThemedText type="subtitle">Application received.</ThemedText>
          <ThemedText type="muted" style={styles.doneBody}>
            A member of the community will reach out to you on the number you shared. If approved, you’ll get an
            email invitation to set up your writer login, and your site goes live at{' '}
            <ThemedText type="muted" style={[styles.doneBody, { fontFamily: FONTS.serifSemiBold, color: colors.text }]}>
              {live}
            </ThemedText>
            .
          </ThemedText>
          <GlassButton label="Done" onPress={close} variant="secondary" style={{ marginTop: SPACE[2] }} />
        </GlassCard>
      </ScreenScroll>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenScroll header={header} keyboardDismissMode="on-drag">
        <ThemedText type="muted" style={styles.intro}>
          If you share the name and you write — poems, plays, essays, anything — this is how you get your own{' '}
          <ThemedText type="muted" style={[styles.intro, { fontFamily: FONTS.serifSemiBold, color: colors.text }]}>
            yourname.{SITE_DOMAIN}
          </ThemedText>
          . The family reviews every application.
        </ThemedText>

        <GlassCard padded style={styles.panel}>
          <View style={styles.pair}>
            <View style={styles.flex}>
              <GlassInput
                label="First name"
                value={fields.firstName}
                onChangeText={(v) => set('firstName', v)}
                placeholder="Ananta"
                maxLength={60}
                autoCapitalize="words"
                autoComplete="given-name"
                textContentType="givenName"
                returnKeyType="next"
                error={errors.firstName}
              />
            </View>
            <View style={styles.flex}>
              <GlassInput
                label="Last name"
                value={fields.lastName}
                onChangeText={(v) => set('lastName', v)}
                maxLength={60}
                autoCapitalize="words"
                autoComplete="family-name"
                textContentType="familyName"
                returnKeyType="next"
                error={errors.lastName}
              />
            </View>
          </View>

          <GlassInput
            label="Your subdomain"
            value={fields.requestedSlug}
            onChangeText={(v) => set('requestedSlug', v.toLowerCase().replace(/\s+/g, ''))}
            placeholder="ananta"
            maxLength={31}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            keyboardType={Platform.OS === 'ios' ? 'ascii-capable' : 'default'}
            returnKeyType="next"
            error={errors.requestedSlug}
            helper={`${fields.requestedSlug || 'yourname'}.${SITE_DOMAIN}`}
          />

          <GlassInput
            label="Email"
            value={fields.email}
            onChangeText={(v) => set('email', v)}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="next"
            error={errors.email}
            helper="If approved, your invitation to set up your login lands here."
          />

          <GlassInput
            label="Phone"
            value={fields.phone}
            onChangeText={(v) => set('phone', v)}
            placeholder="+91 98765 43210"
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            returnKeyType="done"
            error={errors.phone}
            helper="A member of the community will reach out to you on this number."
          />

          <View style={styles.field}>
            <ThemedText style={styles.fieldLabel}>What do you write?</ThemedText>
            <View style={styles.genres} accessibilityRole="radiogroup" accessibilityLabel="What do you write?">
              {WORK_TYPES.map((type) => {
                const selected = fields.genre === type;
                return (
                  <Pressable
                    key={type}
                    onPress={() => set('genre', type)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    accessibilityLabel={GENRE_LABELS[type]}
                    style={({ pressed }) => [styles.genreHit, { opacity: pressed ? 0.7 : 1 }]}
                  >
                    <TagPill label={GENRE_LABELS[type]} solid={selected} />
                  </Pressable>
                );
              })}
            </View>
          </View>

          <GlassInput
            label="Tell us about yourself"
            hint="(optional)"
            value={fields.message}
            onChangeText={(v) => set('message', v)}
            placeholder="How you're related, what you write, a sample if you like..."
            multiline
            maxLength={2000}
            textAlignVertical="top"
            helper={fields.message.length > 1800 ? `${2000 - fields.message.length} characters left` : undefined}
          />

          {submitError ? (
            <ThemedText color={colors.danger} style={styles.submitError} accessibilityLiveRegion="assertive" accessibilityRole="alert">
              {submitError}
            </ThemedText>
          ) : null}

          <View style={styles.privacy}>
            <ThemedText type="muted" style={styles.privacyText}>
              We use these details only to review your application.
            </ThemedText>
            <Pressable
              onPress={() => Linking.openURL(PRIVACY_URL).catch(() => toast.error("Couldn't open that link on this phone."))}
              accessibilityRole="link"
              accessibilityLabel="Privacy policy"
              style={({ pressed }) => [styles.privacyLink, { opacity: pressed ? 0.6 : 1 }]}
            >
              <ThemedText type="link" style={styles.privacyText}>
                Privacy policy ↗︎
              </ThemedText>
            </Pressable>
          </View>

          <GlassButton
            label={state === 'submitting' ? 'Sending...' : 'Apply for your subdomain'}
            onPress={() => void submit()}
            loading={state === 'submitting'}
            block
            style={{ marginTop: SPACE[2] }}
          />
        </GlassCard>
      </ScreenScroll>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  close: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', marginRight: -SPACE[2] },
  closeGlyph: { color: '#fff', fontSize: 30, lineHeight: 34, fontFamily: FONTS.serif },
  intro: { fontSize: 16, lineHeight: 25 },
  panel: { gap: SPACE[4] },
  pair: { flexDirection: 'row', gap: SPACE[3] },
  field: { gap: 8 },
  fieldLabel: { fontFamily: FONTS.serifSemiBold, fontSize: 14, lineHeight: 20 },
  genres: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE[2] },
  genreHit: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 2 },
  doneBody: { fontSize: 15, lineHeight: 23 },
  submitError: { fontSize: 14, lineHeight: 20 },
  privacy: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: SPACE[2] },
  privacyText: { fontSize: 14, lineHeight: 20 },
  privacyLink: { minHeight: 44, justifyContent: 'center' },
});
