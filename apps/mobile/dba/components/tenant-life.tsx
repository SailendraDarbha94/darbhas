import { StyleSheet, View } from 'react-native';

import { GlassCard } from '@/components/glass-card';
import { SectionHeading } from '@/components/section-heading';
import { ThemedText } from '@/components/themed-text';
import { FONTS, RADIUS, SPACE, type WriterPalette } from '@/constants/theme';
import type { TenantProfile, TimelineEntry } from '@/lib/types';

/**
 * The "Life" section of a writer's page: birth and parents as glass tiles,
 * then Education and Career as timelines with accent dots — the web
 * TenantLife, in the writer's palette. Renders nothing when there is nothing.
 */
export function TenantLife({ profile, palette }: { profile: TenantProfile; palette: WriterPalette }) {
  const facts: { label: string; value: string }[] = [];
  if (profile.born?.date) facts.push({ label: 'Date of birth', value: profile.born.date });
  if (profile.born?.place) facts.push({ label: 'Place of birth', value: profile.born.place });
  if (profile.parents?.father) facts.push({ label: 'Father', value: profile.parents.father });
  if (profile.parents?.mother) facts.push({ label: 'Mother', value: profile.parents.mother });

  const education = profile.education ?? [];
  const career = profile.career ?? [];
  if (facts.length === 0 && education.length === 0 && career.length === 0) return null;

  return (
    <View style={styles.section}>
      <SectionHeading title="Life" color={palette.text} accent={palette.accent} />

      {facts.length ? (
        <View style={styles.tiles}>
          {facts.map((fact) => (
            <GlassCard key={fact.label} palette={palette} style={styles.tile}>
              <ThemedText type="label" color={palette.accent}>
                {fact.label}
              </ThemedText>
              <ThemedText color={palette.text} style={styles.tileValue}>
                {fact.value}
              </ThemedText>
            </GlassCard>
          ))}
        </View>
      ) : null}

      {education.length ? <Timeline title="Education" entries={education} palette={palette} /> : null}
      {career.length ? <Timeline title="Career" entries={career} palette={palette} /> : null}
    </View>
  );
}

function Timeline({ title, entries, palette }: { title: string; entries: TimelineEntry[]; palette: WriterPalette }) {
  return (
    <View style={styles.timeline} accessibilityRole="list" accessibilityLabel={title}>
      <ThemedText type="label" color={palette.accent} style={styles.timelineTitle} accessibilityRole="header">
        {title}
      </ThemedText>
      <View style={[styles.rail, { borderLeftColor: `${palette.accent}33` }]}>
        {entries.map((entry, i) => (
          <View key={`${entry.period}-${i}`} style={styles.entry}>
            <View style={[styles.dot, { backgroundColor: palette.accent }]} />
            <ThemedText color={palette.muted} style={styles.period}>
              {entry.period}
            </ThemedText>
            <ThemedText color={palette.text} style={styles.entryTitle}>
              {entry.title}
            </ThemedText>
            {entry.detail ? (
              <ThemedText color={palette.muted} style={styles.detail}>
                {entry.detail}
              </ThemedText>
            ) : null}
          </View>
        ))}
      </View>
    </View>
  );
}

const RAIL_GAP = SPACE[5];

const styles = StyleSheet.create({
  section: { gap: SPACE[5] },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE[3] },
  tile: { flexGrow: 1, flexBasis: '46%', padding: SPACE[4], borderRadius: RADIUS.md, gap: 4 },
  tileValue: { fontSize: 16, lineHeight: 23 },
  timeline: { gap: SPACE[3] },
  timelineTitle: { letterSpacing: 2.2 },
  rail: { borderLeftWidth: 2, paddingLeft: RAIL_GAP, gap: SPACE[5], marginLeft: 4 },
  entry: { position: 'relative', gap: 2 },
  dot: { position: 'absolute', left: -RAIL_GAP - 5, top: 7, width: 8, height: 8, borderRadius: 4 },
  period: { fontSize: 13, lineHeight: 18 },
  entryTitle: { fontFamily: FONTS.serifSemiBold, fontSize: 17, lineHeight: 24 },
  detail: { fontSize: 14, lineHeight: 21 },
});
