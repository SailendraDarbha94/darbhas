import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useNavigation, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';

import { GlassButton } from '@/components/glass-button';
import { GlassCard } from '@/components/glass-card';
import { GlassHeader } from '@/components/glass-header';
import { GlassInput } from '@/components/glass-input';
import { Markdown } from '@/components/markdown';
import { ScreenScroll } from '@/components/screen';
import { Segmented, type SegmentOption } from '@/components/segmented';
import { MarkdownHelp } from '@/components/studio/markdown-help';
import { ThemedText } from '@/components/themed-text';
import { FONTS, MOTION, RADIUS, SPACE } from '@/constants/theme';
import { useAnnounce } from '@/hooks/use-announce';
import { useAppTheme } from '@/hooks/use-app-theme';
import { adminApi, isOffline, SITE_DOMAIN } from '@/lib/api';
import { uploadMedia } from '@/lib/supabase';
import {
  FLEURON,
  formatDate,
  GENRE_LABELS,
  WORK_TYPES,
  type Tenant,
  type Work,
  type WorkLang,
  type WorkType,
} from '@/lib/types';
import { useSession } from '@/src/SessionProvider';
import { useToast } from '@/src/ToastProvider';

const TITLE_MAX = 200;
const EXCERPT_MAX = 300;

const TYPE_OPTIONS: SegmentOption<WorkType>[] = WORK_TYPES.map((t) => ({ value: t, label: GENRE_LABELS[t] }));
const LANG_OPTIONS: SegmentOption<WorkLang>[] = [
  { value: 'en', label: 'English' },
  { value: 'te', label: 'Telugu · తెలుగు' },
];

interface FieldErrors {
  tenantId?: string;
  title?: string;
}

type Busy = 'draft' | 'publish' | 'delete' | null;

/* ------------------------------------------------------------------ */
/* Dates: the picker speaks Date, the API speaks YYYY-MM-DD.           */
/* ------------------------------------------------------------------ */

/** "2026-07-06" → local midnight on that day (toISOString would shift it by the timezone). */
function parseLocalDate(iso: string | null): Date | null {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function toLocalISODate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/* ------------------------------------------------------------------ */
/* Small local pieces                                                  */
/* ------------------------------------------------------------------ */

/** The same label row GlassInput draws, for fields that aren't text inputs. */
function FieldLabel({ label, hint, right }: { label: string; hint?: string; right?: ReactNode }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.labelRow}>
      <Text style={[styles.label, { color: colors.text }]}>
        {label}
        {hint ? <Text style={[styles.hint, { color: colors.muted }]}> {hint}</Text> : null}
      </Text>
      {right}
    </View>
  );
}

/** The little "i" beside the Body label — a 44pt target around a 22pt mark. */
function HelpToggle({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="button"
      accessibilityLabel={open ? 'Hide formatting help' : 'Show formatting help'}
      accessibilityState={{ expanded: open }}
      hitSlop={6}
      style={({ pressed }) => [styles.helpHit, { opacity: pressed ? 0.7 : 1 }]}
    >
      <View
        style={[
          styles.helpMark,
          {
            borderColor: `${colors.accent}80`,
            backgroundColor: open ? colors.accent : 'transparent',
          },
        ]}
      >
        <Text style={[styles.helpGlyph, { color: open ? colors.onAccent : colors.accent }]}>i</Text>
      </View>
    </Pressable>
  );
}

function InlineError({ text }: { text: string }) {
  const { colors } = useAppTheme();
  useAnnounce(text);
  return (
    <Text accessibilityLiveRegion="polite" style={[styles.under, { color: colors.danger }]}>
      {text}
    </Text>
  );
}

/* ------------------------------------------------------------------ */
/* The editor                                                          */
/* ------------------------------------------------------------------ */

/**
 * Every field and behaviour of apps/web/app/admin/works/work-editor.tsx,
 * adapted to the phone: segmented pickers instead of selects, the system
 * date picker, the photo library for covers, and a preview that swaps in for
 * the body. Owns the whole screen (header included) so the keyboard and the
 * scroll are one problem, not two.
 */
export function WorkEditor({ work }: { work?: Work }) {
  const { token, me, isAdmin } = useSession();
  const toast = useToast();
  const router = useRouter();
  const navigation = useNavigation();
  const { colors, scheme } = useAppTheme();
  const reduceMotion = useReducedMotion();

  const [title, setTitle] = useState(work?.title ?? '');
  const [type, setType] = useState<WorkType>(work?.type ?? 'poem');
  const [lang, setLang] = useState<WorkLang>(work?.lang === 'te' ? 'te' : 'en');
  const [date, setDate] = useState<string | null>(work?.publishedAt ? work.publishedAt.slice(0, 10) : null);
  const [tags, setTags] = useState(work?.tags.join(', ') ?? '');
  const [excerpt, setExcerpt] = useState(work?.excerpt ?? '');
  const [coverUrl, setCoverUrl] = useState<string | null>(work?.coverUrl ?? null);
  const [body, setBody] = useState(work?.body ?? '');
  const [tenantId, setTenantId] = useState<string | null>(null);

  const [tenants, setTenants] = useState<Tenant[] | null>(null);
  const [tenantsError, setTenantsError] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [preview, setPreview] = useState(false);
  const [showIosPicker, setShowIosPicker] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState<Busy>(null);
  const [errors, setErrors] = useState<FieldErrors>({});

  // Admins must pick which writer a new work belongs to (writers are scoped
  // server-side, so they never see the picker). "Retry" bumps the attempt.
  const [tenantsAttempt, setTenantsAttempt] = useState(0);
  useEffect(() => {
    if (!token || !isAdmin) return;
    let cancelled = false;
    adminApi
      .listAllTenants(token)
      .then((list) => {
        if (!cancelled) setTenants(list);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setTenantsError(
          isOffline(e)
            ? "Couldn't reach darbha.info to load the writers — check your connection."
            : 'Could not load the list of writers.',
        );
      });
    return () => {
      cancelled = true;
    };
  }, [token, isAdmin, tenantsAttempt]);

  const retryTenants = useCallback(() => {
    setTenantsError(null);
    setTenantsAttempt((n) => n + 1);
  }, []);

  const selectedTenant = useMemo(
    () => tenants?.find((t) => t.id === (work ? work.tenantId : tenantId)) ?? null,
    [tenants, tenantId, work],
  );
  const dateValue = useMemo(() => parseLocalDate(date) ?? new Date(), [date]);
  // A date picked here can be taken back, but a saved one can only be changed:
  // the API has no way to clear a stored date.
  const canClearDate = date !== null && !work?.publishedAt;

  /* ----- date ----- */

  function openDatePicker() {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: dateValue,
        mode: 'date',
        onValueChange: (_event, picked) => setDate(toLocalISODate(picked)),
        ...(canClearDate
          ? { neutralButton: { label: 'Clear' }, onNeutralButtonPress: () => setDate(null) }
          : {}),
      });
      return;
    }
    setShowIosPicker((v) => !v);
  }

  /* ----- cover ----- */

  async function pickCover() {
    if (uploading) return;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) return;
      setUploading(true);
      setCoverUrl(await uploadMedia(asset.uri, asset.mimeType, 'covers'));
    } catch (e) {
      toast.error(e instanceof Error ? `Upload failed: ${e.message}` : 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  /* ----- save / delete ----- */

  // Create mode can't submit until we know who's saving (and, for admins,
  // until the writer picker has loaded) — otherwise tenantId is unenforced.
  const submitBlocked = busy !== null || uploading || (!work && (!me || (isAdmin && !tenants)));

  /** After a slow save the writer may already have gone back; don't pop a second screen. */
  function leaveEditor() {
    if (navigation.isFocused()) router.back();
    else setBusy(null);
  }

  async function save(publish: boolean) {
    if (!token || submitBlocked) return;

    const cleanTitle = title.trim();
    const next: FieldErrors = {};
    if (!cleanTitle) next.title = 'Give it a title.';
    else if (cleanTitle.length > TITLE_MAX) next.title = `Keep the title under ${TITLE_MAX} characters.`;
    if (!work && isAdmin && !tenantId) next.tenantId = 'Choose whose site this belongs to.';
    setErrors(next);
    if (next.title || next.tenantId) {
      toast.error(next.title ?? next.tenantId ?? 'Something needs attention first.');
      return;
    }

    setBusy(publish ? 'publish' : 'draft');
    const payload: Partial<Work> = {
      // Only present in create mode for admins (the picker enforces a choice).
      ...(!work && isAdmin && tenantId ? { tenantId } : {}),
      title: cleanTitle,
      type,
      lang,
      // Like the cover: omitted when empty, but clearing an existing one must
      // be explicit — null clears it.
      excerpt: excerpt.trim() || (work?.excerpt ? null : undefined),
      body,
      tags: tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      // Like the web, an absent cover is simply omitted — except when an
      // existing one was removed here, which the web can't do; null clears it.
      coverUrl: coverUrl ?? (work?.coverUrl ? null : undefined),
      published: publish,
      // The date shown on the site — when it was written, not when it was uploaded.
      publishedAt: date ?? undefined,
    };

    try {
      if (work) {
        await adminApi.updateWork(token, work.id, payload);
      } else {
        await adminApi.createWork(token, payload);
      }
      toast.success(publish ? `Published "${cleanTitle}"` : `Saved draft "${cleanTitle}"`);
      leaveEditor();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed to save — try again.');
      setBusy(null);
    }
  }

  function confirmDelete() {
    if (!work || !token || busy) return;
    Alert.alert(`Delete "${work.title}"?`, 'This cannot be undone.', [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void remove() },
    ]);
  }

  async function remove() {
    if (!work || !token) return;
    setBusy('delete');
    try {
      await adminApi.deleteWork(token, work.id);
      toast.success(`Deleted "${work.title}"`);
      leaveEditor();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed to delete — try again.');
      setBusy(null);
    }
  }

  /* ----- render ----- */

  const headerSubtitle = work
    ? `${work.published ? 'Published' : 'Draft'} · last saved ${formatDate(work.updatedAt)}`
    : 'Drafts stay private until you publish them.';

  const titleCounter = title.length >= TITLE_MAX - 50 ? `${title.length}/${TITLE_MAX}` : undefined;
  const excerptCounter = excerpt.length >= EXCERPT_MAX - 60 ? `${excerpt.length}/${EXCERPT_MAX}` : undefined;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
      <ScreenScroll
        header={
          <GlassHeader
            eyebrow="Studio"
            title={work ? 'Edit work' : 'New work'}
            subtitle={headerSubtitle}
            onBack={() => router.back()}
          />
        }
      >
        <Animated.View entering={reduceMotion ? undefined : FadeInUp.duration(MOTION.slow)} style={styles.stack}>
          {/* ---------- Details ---------- */}
          <GlassCard padded style={styles.card}>
            {isAdmin && !work ? (
              <View style={styles.field}>
                <FieldLabel label="Writer" hint="(whose site does this belong to?)" />
                {tenants ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={styles.hscroll}
                  >
                    <Segmented
                      options={tenants.map((t) => ({ value: t.id, label: t.displayName }))}
                      value={tenantId ?? ''}
                      onChange={(id) => {
                        setTenantId(id);
                        if (errors.tenantId) setErrors((e) => ({ ...e, tenantId: undefined }));
                      }}
                      accessibilityLabel="Writer"
                    />
                  </ScrollView>
                ) : tenantsError ? (
                  <View style={styles.inlineRow}>
                    <ThemedText color={colors.danger} style={[styles.under, styles.grow]}>
                      {tenantsError}
                    </ThemedText>
                    <GlassButton label="Retry" variant="ghost" small onPress={retryTenants} />
                  </View>
                ) : (
                  <View style={styles.inlineRow}>
                    <ActivityIndicator size="small" color={colors.accent} />
                    <ThemedText type="muted">Loading the writers…</ThemedText>
                  </View>
                )}
                {selectedTenant ? (
                  <ThemedText type="muted" style={styles.under}>
                    Publishing to {selectedTenant.slug}.{SITE_DOMAIN}
                  </ThemedText>
                ) : null}
                {errors.tenantId ? <InlineError text={errors.tenantId} /> : null}
              </View>
            ) : null}

            {isAdmin && work ? (
              tenants ? (
                <ThemedText type="muted">
                  Writer:{' '}
                  <ThemedText style={styles.strong}>{selectedTenant?.displayName ?? work.tenantId}</ThemedText>
                </ThemedText>
              ) : tenantsError ? (
                <View style={styles.inlineRow}>
                  <ThemedText color={colors.danger} style={[styles.under, styles.grow]}>
                    {tenantsError}
                  </ThemedText>
                  <GlassButton label="Retry" variant="ghost" small onPress={retryTenants} />
                </View>
              ) : null
            ) : null}

            <GlassInput
              label="Title"
              lang={lang}
              value={title}
              onChangeText={(v) => {
                setTitle(v);
                if (errors.title) setErrors((e) => ({ ...e, title: undefined }));
              }}
              maxLength={TITLE_MAX}
              error={errors.title}
              helper={titleCounter}
              returnKeyType="done"
              editable={busy === null}
            />

            <View style={styles.field}>
              <FieldLabel label="Type" />
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.hscroll}
              >
                <Segmented options={TYPE_OPTIONS} value={type} onChange={setType} accessibilityLabel="Type" />
              </ScrollView>
            </View>

            <View style={styles.field}>
              <FieldLabel label="Language" />
              <Segmented options={LANG_OPTIONS} value={lang} onChange={setLang} accessibilityLabel="Language" />
            </View>

            <View style={styles.field}>
              <FieldLabel label="Date" hint="(when it was written)" />
              <View style={styles.inlineRow}>
                <GlassButton
                  label={date ? formatDate(date) : 'Choose a date'}
                  variant="secondary"
                  onPress={openDatePicker}
                  style={styles.grow}
                  accessibilityLabel={date ? `Date: ${formatDate(date)}. Change date` : 'Choose a date'}
                />
                {canClearDate ? (
                  <GlassButton
                    label="Clear"
                    variant="ghost"
                    small
                    onPress={() => {
                      setDate(null);
                      setShowIosPicker(false);
                    }}
                    accessibilityLabel="Clear the date"
                  />
                ) : null}
              </View>
              {Platform.OS === 'ios' && showIosPicker ? (
                <DateTimePicker
                  value={dateValue}
                  mode="date"
                  display="inline"
                  themeVariant={scheme}
                  accentColor={colors.accent}
                  onValueChange={(_event, picked) => setDate(toLocalISODate(picked))}
                />
              ) : null}
              {!date ? (
                <ThemedText type="muted" style={styles.under}>
                  Left blank, the site shows the day it was published.
                </ThemedText>
              ) : null}
            </View>

            <GlassInput
              label="Tags"
              hint="(comma separated)"
              value={tags}
              onChangeText={setTags}
              autoCapitalize="none"
              placeholder="monsoon, childhood, Vizag"
              returnKeyType="done"
              editable={busy === null}
            />

            <GlassInput
              label="Excerpt"
              hint="(shown on cards)"
              lang={lang}
              value={excerpt}
              onChangeText={setExcerpt}
              maxLength={EXCERPT_MAX}
              helper={excerptCounter}
              multiline
              style={styles.excerpt}
              editable={busy === null}
            />
          </GlassCard>

          {/* ---------- Cover ---------- */}
          <GlassCard padded style={styles.card}>
            <FieldLabel label="Cover image" hint="(optional)" />
            {coverUrl ? (
              <Image
                source={{ uri: coverUrl }}
                style={styles.cover}
                contentFit="cover"
                transition={200}
                accessibilityLabel="Cover image"
                accessibilityIgnoresInvertColors
              />
            ) : null}
            <View style={styles.inlineRow}>
              <GlassButton
                label={uploading ? 'Uploading…' : coverUrl ? 'Change cover' : 'Choose cover'}
                variant="secondary"
                small
                onPress={() => void pickCover()}
                loading={uploading}
                disabled={busy !== null}
              />
              {coverUrl && !uploading ? (
                <GlassButton
                  label="Remove"
                  variant="ghost"
                  small
                  onPress={() => setCoverUrl(null)}
                  disabled={busy !== null}
                  accessibilityLabel="Remove cover image"
                />
              ) : null}
            </View>
          </GlassCard>

          {/* ---------- Body or Preview ---------- */}
          {preview ? (
            <GlassCard padded style={styles.card}>
              <View>
                <ThemedText type="label">Preview</ThemedText>
                <ThemedText type="muted" style={styles.under}>
                  — colours and fonts follow the writer&apos;s theme on the live site
                </ThemedText>
              </View>
              <ThemedText type="display" lang={lang} style={styles.previewTitle}>
                {title.trim() || '(untitled)'}
              </ThemedText>
              {date ? <ThemedText type="muted">{formatDate(date)}</ThemedText> : null}
              <ThemedText color={colors.accent} style={styles.previewFleuron} accessibilityElementsHidden importantForAccessibility="no">
                {FLEURON}
              </ThemedText>
              {coverUrl ? (
                <Image
                  source={{ uri: coverUrl }}
                  style={styles.previewCover}
                  contentFit="cover"
                  transition={200}
                  accessibilityIgnoresInvertColors
                />
              ) : null}
              {body.trim() ? (
                <Markdown body={body} lang={lang} fontSize={18} lineHeight={32} />
              ) : (
                <ThemedText type="muted">Nothing to preview yet — write something first.</ThemedText>
              )}
            </GlassCard>
          ) : (
            <GlassCard padded style={styles.card}>
              <FieldLabel
                label="Body"
                hint="(Markdown)"
                right={<HelpToggle open={showHelp} onToggle={() => setShowHelp((v) => !v)} />}
              />
              {showHelp ? <MarkdownHelp /> : null}
              <GlassInput
                accessibilityLabel="Body"
                mono
                lang={lang}
                multiline
                scrollEnabled={false}
                value={body}
                onChangeText={setBody}
                placeholder={'# Title\n\nWrite here…'}
                style={styles.body}
                editable={busy === null}
              />
            </GlassCard>
          )}

          {/* ---------- Actions ---------- */}
          <View style={styles.actions}>
            <GlassButton
              label={work?.published ? 'Save' : 'Publish'}
              onPress={() => void save(true)}
              loading={busy === 'publish'}
              disabled={submitBlocked}
              block
            />
            <View style={styles.inlineRow}>
              <GlassButton
                label={work?.published ? 'Unpublish' : 'Save draft'}
                variant="secondary"
                onPress={() => void save(false)}
                loading={busy === 'draft'}
                disabled={submitBlocked}
                style={styles.grow}
                accessibilityLabel={work?.published ? 'Unpublish and save as a draft' : 'Save draft'}
              />
              <GlassButton
                label={preview ? 'Back to editing' : 'Preview'}
                variant="ghost"
                onPress={() => setPreview((v) => !v)}
                style={styles.grow}
              />
            </View>
            {work?.published ? (
              <ThemedText type="muted" style={styles.under}>
                Unpublish takes it off your site and keeps it here as a draft.
              </ThemedText>
            ) : null}
            {!work && !me ? (
              <ThemedText type="muted" style={styles.under}>
                Waiting for your account details before you can save…
              </ThemedText>
            ) : null}
            {work ? (
              <GlassButton
                label="Delete this work"
                variant="danger"
                onPress={confirmDelete}
                loading={busy === 'delete'}
                disabled={busy !== null && busy !== 'delete'}
                style={styles.delete}
              />
            ) : null}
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
  field: { gap: 6 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE[2] },
  label: { fontFamily: FONTS.serifSemiBold, fontSize: 14, lineHeight: 20 },
  hint: { fontFamily: FONTS.serif },
  under: { fontFamily: FONTS.serif, fontSize: 13, lineHeight: 18 },
  strong: { fontFamily: FONTS.serifSemiBold, fontSize: 14, lineHeight: 20 },
  grow: { flex: 1 },
  hscroll: { paddingRight: SPACE[2] },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE[3] },
  excerpt: { minHeight: 80 },
  cover: { width: '100%', aspectRatio: 16 / 9, borderRadius: RADIUS.md },
  body: { minHeight: 260, fontSize: 15, lineHeight: 24 },
  helpHit: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', marginVertical: -11 },
  helpMark: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth * 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  helpGlyph: { fontFamily: FONTS.serifSemiBold, fontSize: 12, lineHeight: 14 },
  previewTitle: { fontSize: 28, lineHeight: 34 },
  previewFleuron: { fontSize: 16, lineHeight: 22, letterSpacing: 8, opacity: 0.5, marginVertical: SPACE[1] },
  previewCover: { width: '100%', aspectRatio: 16 / 9, borderRadius: RADIUS.md, marginBottom: SPACE[2] },
  actions: { gap: SPACE[3] },
  delete: { alignSelf: 'flex-end', marginTop: SPACE[2] },
});
