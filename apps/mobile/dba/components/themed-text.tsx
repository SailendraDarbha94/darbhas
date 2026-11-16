import { StyleSheet, Text, type TextProps } from 'react-native';

import { FONTS, fontFor } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';

export type ThemedTextProps = TextProps & {
  /** Explicit colour; defaults to the theme's text (or muted for `muted`). */
  color?: string;
  type?: 'default' | 'display' | 'title' | 'subtitle' | 'label' | 'muted' | 'link';
  /** "te" switches to the Telugu face at the same weight. */
  lang?: string;
};

/** Text in the app's serif, themed. Every piece of copy goes through here. */
export function ThemedText({ style, color, type = 'default', lang, ...rest }: ThemedTextProps) {
  const { colors } = useAppTheme();
  const weight = type === 'display' || type === 'title' || type === 'subtitle' ? 'semibold' : 'regular';
  const resolved =
    color ?? (type === 'muted' ? colors.muted : type === 'link' || type === 'label' ? colors.accent : colors.text);

  return (
    <Text
      style={[
        { color: resolved, fontFamily: fontFor(lang, weight) },
        styles[type],
        type === 'label' && { fontFamily: lang === 'te' ? FONTS.teluguSemiBold : FONTS.serifSemiBold },
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  default: { fontSize: 16, lineHeight: 24 },
  display: { fontSize: 32, lineHeight: 38 },
  title: { fontSize: 22, lineHeight: 28 },
  subtitle: { fontSize: 18, lineHeight: 26 },
  label: { fontSize: 11, lineHeight: 16, letterSpacing: 1.6, textTransform: 'uppercase' },
  muted: { fontSize: 14, lineHeight: 20 },
  link: { fontSize: 16, lineHeight: 24 },
});
