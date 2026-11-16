import { StyleSheet, Text, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { FONTS, RADIUS, SPACE } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';

/**
 * Only what the public pages actually style — core Markdown, no tables etc.
 * Mirrors MARKDOWN_TIPS in apps/web/app/admin/works/work-editor.tsx; keep the
 * two in step so the app and the web studio promise the same toolkit.
 */
export const MARKDOWN_TIPS: { syntax: string; result: string }[] = [
  { syntax: '# Big heading', result: 'a large section title' },
  { syntax: '## Heading', result: 'a smaller section title' },
  { syntax: '*words*', result: 'italic — nice for stage directions' },
  { syntax: '**words**', result: 'bold' },
  { syntax: '(blank line)', result: 'starts a new stanza or paragraph' },
  { syntax: '(single line break)', result: 'kept as-is — write verse naturally' },
  { syntax: '> line', result: 'an indented quote' },
  { syntax: '---', result: 'a ❦ divider — needs a blank line above and below it' },
  { syntax: '- item', result: 'a bulleted list' },
  { syntax: '[words](https://…)', result: 'a link' },
  { syntax: '![](https://…)', result: 'a picture from a URL' },
];

/**
 * The formatting cheat-sheet that unfolds under the Body label. A tinted
 * panel rather than a GlassCard: it lives inside the body's card, and glass
 * never stacks on glass.
 */
export function MarkdownHelp() {
  const { colors, glass } = useAppTheme();

  return (
    <View
      accessibilityLabel="How formatting works"
      style={[styles.panel, { backgroundColor: colors.accentSoft, borderColor: `${colors.accent}33` }]}
    >
      <ThemedText style={styles.heading}>How formatting works</ThemedText>
      <View style={styles.rows}>
        {MARKDOWN_TIPS.map((tip) => (
          <View key={tip.syntax} style={styles.row}>
            <View style={[styles.code, { backgroundColor: glass.solid, borderColor: colors.border }]}>
              <Text style={[styles.codeText, { color: colors.text }]}>{tip.syntax}</Text>
            </View>
            <ThemedText type="muted" style={styles.result}>
              {tip.result}
            </ThemedText>
          </View>
        ))}
      </View>
      <ThemedText type="muted" style={styles.footer}>
        That&apos;s the whole toolkit — anything fancier renders as plain text. Use Preview (next to
        Publish) to see it exactly as readers will.
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: SPACE[4],
    gap: SPACE[3],
  },
  heading: { fontFamily: FONTS.serifSemiBold, fontSize: 15, lineHeight: 20 },
  rows: { gap: SPACE[2] },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACE[3] },
  code: {
    borderRadius: RADIUS.sm,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  codeText: { fontFamily: FONTS.mono, fontSize: 12, lineHeight: 16 },
  result: { flex: 1, paddingTop: 1 },
  footer: { fontSize: 13, lineHeight: 18 },
});
