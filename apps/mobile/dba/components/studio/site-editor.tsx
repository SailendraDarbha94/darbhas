import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { GlassButton } from '@/components/glass-button';
import { GlassCard } from '@/components/glass-card';
import { GlassInput } from '@/components/glass-input';
import { ThemeSwatches } from '@/components/studio/theme-swatches';
import { ThemedText } from '@/components/themed-text';
import { FONTS, RADIUS, SPACE } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';
import { adminApi, isOffline, tenantUrl } from '@/lib/api';
import { uploadMedia } from '@/lib/supabase';
import {
  GENRE_GLYPHS,
  SITE_FONTS,
  type Tenant,
  type TenantProfile,
  type TenantTheme,
  type ThemePreset,
  type TimelineEntry,
} from '@/lib/types';
import { useToast } from '@/src/ToastProvider';

interface RowsState {
  education: TimelineEntry[];
  career: TimelineEntry[];
}

const NAME_MAX = 80;
const TAGLINE_MAX = 140;

/**
 * Editor for a tenant's public identity + "Life" profile — the website's
 * SiteEditor, field for field. Every field is optional except the name;
 * anything left blank simply doesn't appear on the public site.
 * Mount with key={tenant.id} so switching sites resets the form.
 */
export function SiteEditor({
  tenant,
  token,
  onSaved,
}: {
  tenant: Tenant;
  token: string;
  /** The server's updated tenant, so the caller can refresh its copy. */
  onSaved?: (tenant: Tenant) => void;
}) {
  const toast = useToast();
  const theme = tenant.theme as TenantTheme;
  const profile = (tenant.profile ?? {}) as TenantProfile;

  const [displayName, setDisplayName] = useState(tenant.displayName);
  const [tagline, setTagline] = useState(tenant.tagline ?? '');
  const [bio, setBio] = useState(tenant.bio ?? '');
  const [avatarUrl, setAvatarUrl] = useState(tenant.avatarUrl ?? '');
  const [preset, setPreset] = useState<ThemePreset>(theme?.preset ?? 'ivory');
  const [fontFamily, setFontFamily] = useState(theme?.font ?? '');

  const [roles, setRoles] = useState((profile.roles ?? []).join(', '));
  const [bornDate, setBornDate] = useState(profile.born?.date ?? '');
  const [bornPlace, setBornPlace] = useState(profile.born?.place ?? '');
  const [father, setFather] = useState(profile.parents?.father ?? '');
  const [mother, setMother] = useState(profile.parents?.mother ?? '');
  const [rows, setRows] = useState<RowsState>({
    education: profile.education ?? [],
    career: profile.career ?? [],
  });

  const [nameError, setNameError] = useState<string | undefined>();
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);

  function mutateRows(kind: keyof RowsState, fn: (list: TimelineEntry[]) => TimelineEntry[]) {
    setRows((prev) => ({ ...prev, [kind]: fn(prev[kind]) }));
  }

  async function pickPhoto() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
      allowsEditing: true,
      aspect: [1, 1],
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    setUploading(true);
    try {
      setAvatarUrl(await uploadMedia(asset.uri, asset.mimeType, 'avatars'));
    } catch (e) {
      toast.error(e instanceof Error ? `Photo upload failed: ${e.message}` : 'Photo upload failed — try again.');
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    const name = displayName.trim();
    if (!name) {
      setNameError('Give the site a name — it heads the page and the gallery card.');
      return;
    }
    setNameError(undefined);
    setBusy(true);

    const cleanRows = (list: TimelineEntry[]) =>
      list
        .map((r) => ({
          period: r.period.trim(),
          title: r.title.trim(),
          detail: r.detail?.trim() || undefined,
        }))
        .filter((r) => r.period || r.title || r.detail);

    const roleList = roles
      .split(',')
      .map((r) => r.trim())
      .filter(Boolean);
    const education = cleanRows(rows.education);
    const career = cleanRows(rows.career);

    // Empty sections are omitted entirely so the public page hides them.
    const nextProfile: TenantProfile = {
      ...(roleList.length ? { roles: roleList } : {}),
      ...(bornDate.trim() || bornPlace.trim()
        ? { born: { date: bornDate.trim() || undefined, place: bornPlace.trim() || undefined } }
        : {}),
      ...(father.trim() || mother.trim()
        ? { parents: { father: father.trim() || undefined, mother: mother.trim() || undefined } }
        : {}),
      ...(education.length ? { education } : {}),
      ...(career.length ? { career } : {}),
    };

    try {
      const saved = await adminApi.updateTenant(token, tenant.id, {
        displayName: name || tenant.displayName,
        tagline: tagline.trim(),
        bio: bio.trim(),
        avatarUrl,
        theme: { ...theme, preset, font: fontFamily || undefined },
        profile: nextProfile,
      });
      onSaved?.(saved);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      toast.success(`Saved ${name || tenant.displayName} — live within a minute.`, {
        label: 'View site →',
        onPress: () => void Linking.openURL(tenantUrl(tenant.slug)),
      });
    } catch (e) {
      toast.error(
        isOffline(e)
          ? "Couldn't reach darbha.info — your changes are still here, try saving again."
          : e instanceof Error
            ? e.message
            : 'Failed to save — try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.stack}>
      {/* ---- Identity ---- */}
      <GlassCard padded style={styles.section}>
        <ThemedText type="label">Identity</ThemedText>

        <GlassInput
          label="Display name"
          value={displayName}
          onChangeText={(v) => {
            setDisplayName(v);
            if (nameError && v.trim()) setNameError(undefined);
          }}
          maxLength={NAME_MAX}
          error={nameError}
          helper={displayName.length >= NAME_MAX - 20 ? `${displayName.length}/${NAME_MAX}` : undefined}
          autoCapitalize="words"
          editable={!busy}
        />
        <GlassInput
          label="Tagline"
          hint="(shown under your name)"
          value={tagline}
          onChangeText={setTagline}
          maxLength={TAGLINE_MAX}
          placeholder="Poems, mostly at night"
          helper={tagline.length >= TAGLINE_MAX - 40 ? `${tagline.length}/${TAGLINE_MAX}` : undefined}
          editable={!busy}
        />
        <GlassInput
          label="Bio"
          hint="(a short introduction)"
          value={bio}
          onChangeText={setBio}
          multiline
          editable={!busy}
        />

        {/* Photo */}
        <View style={styles.field}>
          <ThemedText style={styles.fieldLabel}>Photo</ThemedText>
          <View style={styles.photoRow}>
            <Avatar uri={avatarUrl || null} glyph={GENRE_GLYPHS[tenant.genre]} size={72} />
            <View style={styles.photoActions}>
              <GlassButton
                label={avatarUrl ? 'Replace photo' : 'Choose photo'}
                variant="secondary"
                small
                onPress={() => void pickPhoto()}
                loading={uploading}
                disabled={busy}
              />
              {avatarUrl ? (
                <GlassButton
                  label="Remove photo"
                  variant="danger"
                  small
                  onPress={() => setAvatarUrl('')}
                  disabled={busy || uploading}
                />
              ) : null}
            </View>
          </View>
          <ThemedText type="muted" style={styles.helper}>
            {uploading ? 'Uploading…' : 'Square works best — it sits in a circle on the site.'}
          </ThemedText>
        </View>

        {/* Theme */}
        <View style={styles.field}>
          <ThemedText style={styles.fieldLabel}>Theme</ThemedText>
          <ThemeSwatches value={preset} onChange={setPreset} disabled={busy} showLabels />
          <ThemedText type="muted" style={styles.helper}>
            Colours for your site and gallery card.
          </ThemedText>
        </View>

        {/* Font */}
        <View style={styles.field}>
          <ThemedText style={styles.fieldLabel}>Font</ThemedText>
          <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Site font">
            <FontChip label="Site default" selected={fontFamily === ''} onPress={() => setFontFamily('')} disabled={busy} />
            {SITE_FONTS.map((f) => (
              <FontChip
                key={f.family}
                label={f.label}
                hint={f.category}
                selected={fontFamily === f.family}
                onPress={() => setFontFamily(f.family)}
                disabled={busy}
              />
            ))}
          </View>
          <ThemedText type="muted" style={styles.helper}>
            For your site&apos;s English text — Telugu always renders in Noto Serif Telugu. The faces
            themselves show on the website, not here.
          </ThemedText>
        </View>
      </GlassCard>

      {/* ---- Life ---- */}
      <GlassCard padded style={styles.section}>
        <ThemedText type="label">Life</ThemedText>
        <ThemedText type="muted">
          Everything here is optional — sections you leave blank simply don&apos;t appear on your site.
        </ThemedText>
        <GlassInput
          label="Roles"
          hint="(comma separated)"
          value={roles}
          onChangeText={setRoles}
          placeholder="Educator, Scholar, Poet, Playwright"
          autoCapitalize="words"
          editable={!busy}
        />
        <GlassInput
          label="Date of birth"
          value={bornDate}
          onChangeText={setBornDate}
          placeholder="9th February, 1946"
          editable={!busy}
        />
        <GlassInput
          label="Place of birth"
          value={bornPlace}
          onChangeText={setBornPlace}
          placeholder="Bapatla, Andhra Pradesh"
          autoCapitalize="words"
          editable={!busy}
        />
        <GlassInput label="Father" value={father} onChangeText={setFather} autoCapitalize="words" editable={!busy} />
        <GlassInput label="Mother" value={mother} onChangeText={setMother} autoCapitalize="words" editable={!busy} />
      </GlassCard>

      <TimelineSection
        title="Education"
        rows={rows.education}
        onChange={(fn) => mutateRows('education', fn)}
        placeholders={{ period: 'M.Com', title: 'Andhra University', detail: 'Visakhapatnam, AP' }}
        disabled={busy}
      />
      <TimelineSection
        title="Career"
        rows={rows.career}
        onChange={(fn) => mutateRows('career', fn)}
        placeholders={{
          period: '1998 – 2004',
          title: 'Head of Department of Commerce',
          detail: 'The Bapatla College of Arts & Sciences',
        }}
        disabled={busy}
      />

      <View style={styles.saveRow}>
        <GlassButton label="Save" onPress={() => void save()} loading={busy} disabled={uploading} block />
        <ThemedText type="muted" style={styles.saveNote}>
          {uploading ? 'Finishing the photo upload first…' : 'Changes reach the website within a minute.'}
        </ThemedText>
      </View>
    </View>
  );
}

/** One font choice. The app can't load these faces, so the chip carries the name only. */
function FontChip({
  label,
  hint,
  selected,
  onPress,
  disabled,
}: {
  label: string;
  hint?: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors, glass } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityLabel={hint ? `${label} (${hint})` : label}
      accessibilityState={{ checked: selected, disabled }}
      hitSlop={{ top: 4, bottom: 4 }}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? colors.accentSoft : glass.solid,
          borderColor: selected ? colors.accent : colors.border,
          opacity: disabled ? 0.6 : 1,
          transform: [{ scale: pressed ? 0.97 : 1 }],
        },
        selected && { borderWidth: 1.5 },
      ]}
    >
      <ThemedText
        style={[
          styles.chipText,
          { color: selected ? colors.accent : colors.text },
          selected && { fontFamily: FONTS.serifSemiBold },
        ]}
      >
        {label}
      </ThemedText>
    </Pressable>
  );
}

function TimelineSection({
  title,
  rows,
  onChange,
  placeholders,
  disabled,
}: {
  title: string;
  rows: TimelineEntry[];
  onChange: (fn: (list: TimelineEntry[]) => TimelineEntry[]) => void;
  placeholders: { period: string; title: string; detail: string };
  disabled?: boolean;
}) {
  const { colors } = useAppTheme();

  function setField(index: number, field: keyof TimelineEntry, value: string) {
    onChange((list) => list.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  }
  function move(index: number, delta: -1 | 1) {
    onChange((list) => {
      const next = [...list];
      const j = index + delta;
      if (j < 0 || j >= next.length) return list;
      [next[index], next[j]] = [next[j], next[index]];
      return next;
    });
  }

  return (
    <GlassCard padded style={styles.section}>
      <View style={styles.sectionHead}>
        <ThemedText type="label">{title}</ThemedText>
        <GlassButton
          label="+ Add entry"
          variant="secondary"
          small
          onPress={() => onChange((list) => [...list, { period: '', title: '' }])}
          disabled={disabled}
          accessibilityLabel={`Add ${title.toLowerCase()} entry`}
        />
      </View>

      {rows.length === 0 ? (
        <ThemedText type="muted">No entries yet — this section stays hidden on the public site.</ThemedText>
      ) : (
        rows.map((row, i) => (
          <View key={i} style={[styles.rowBox, { borderColor: colors.border }]}>
            <View style={styles.rowHead}>
              <ThemedText type="muted" style={styles.rowIndex}>
                {i + 1} of {rows.length}
              </ThemedText>
              <View style={styles.rowTools}>
                <RowTool
                  glyph="↑"
                  label={`Move ${title.toLowerCase()} entry ${i + 1} up`}
                  onPress={() => move(i, -1)}
                  disabled={disabled || i === 0}
                />
                <RowTool
                  glyph="↓"
                  label={`Move ${title.toLowerCase()} entry ${i + 1} down`}
                  onPress={() => move(i, 1)}
                  disabled={disabled || i === rows.length - 1}
                />
                <RowTool
                  glyph="✕"
                  label={`Remove ${title.toLowerCase()} entry ${i + 1}`}
                  onPress={() => onChange((list) => list.filter((_, j) => j !== i))}
                  disabled={disabled}
                  danger
                />
              </View>
            </View>
            <GlassInput
              label="Period"
              value={row.period}
              onChangeText={(v) => setField(i, 'period', v)}
              placeholder={placeholders.period}
              editable={!disabled}
            />
            <GlassInput
              label="Title"
              value={row.title}
              onChangeText={(v) => setField(i, 'title', v)}
              placeholder={placeholders.title}
              editable={!disabled}
            />
            <GlassInput
              label="Detail"
              hint="(optional)"
              value={row.detail ?? ''}
              onChangeText={(v) => setField(i, 'detail', v)}
              placeholder={placeholders.detail}
              editable={!disabled}
            />
          </View>
        ))
      )}
    </GlassCard>
  );
}

/** Square 44pt control with a typographic glyph — move up / down / remove. */
function RowTool({
  glyph,
  label,
  onPress,
  disabled,
  danger,
}: {
  glyph: string;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  const { colors, glass } = useAppTheme();
  const tone = danger ? colors.danger : colors.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.tool,
        {
          backgroundColor: pressed && !disabled ? colors.accentSoft : glass.solid,
          borderColor: danger ? `${colors.danger}66` : colors.border,
          opacity: disabled ? 0.35 : 1,
          transform: [{ scale: pressed && !disabled ? 0.95 : 1 }],
        },
      ]}
    >
      <ThemedText color={tone} style={styles.toolGlyph}>
        {glyph}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stack: { gap: SPACE[4] },
  section: { gap: SPACE[4] },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACE[3] },
  field: { gap: 6 },
  fieldLabel: { fontFamily: FONTS.serifSemiBold, fontSize: 14, lineHeight: 20 },
  helper: { fontSize: 13, lineHeight: 18 },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE[4] },
  photoActions: { flex: 1, gap: SPACE[2], alignItems: 'flex-start' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE[2] },
  chip: {
    minHeight: 36,
    paddingHorizontal: SPACE[3],
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: 'center',
  },
  chipText: { fontSize: 14, lineHeight: 20 },
  rowBox: {
    gap: SPACE[3],
    padding: SPACE[3],
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  rowHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowIndex: { fontSize: 12, lineHeight: 16, letterSpacing: 0.4 },
  rowTools: { flexDirection: 'row', gap: SPACE[1] },
  tool: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolGlyph: { fontSize: 18, lineHeight: 22 },
  saveRow: { gap: SPACE[2], alignItems: 'center' },
  saveNote: { textAlign: 'center', fontSize: 13, lineHeight: 18 },
});
