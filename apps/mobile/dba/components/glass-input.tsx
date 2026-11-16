import { useState, type Ref } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { FONTS, RADIUS, SPACE } from '@/constants/theme';
import { useAnnounce } from '@/hooks/use-announce';
import { useAppTheme } from '@/hooks/use-app-theme';

export type GlassInputProps = TextInputProps & {
  /** Forwarded to the TextInput (React 19 passes refs as props), e.g. to chain focus between fields. */
  ref?: Ref<TextInput>;
  label?: string;
  /** Lighter text after the label, e.g. "(optional)". */
  hint?: string;
  /** Shown under the field, announced to screen readers. */
  error?: string;
  /** Shown under the field when there is no error. */
  helper?: string;
  /** Monospace, for the Markdown body. */
  mono?: boolean;
  /** "te" switches the input to the Telugu face. */
  lang?: string;
};

/** Labelled text field with focus, error and helper states. */
export function GlassInput({
  label,
  hint,
  error,
  helper,
  mono,
  lang,
  style,
  multiline,
  onFocus,
  onBlur,
  editable = true,
  ...rest
}: GlassInputProps) {
  const { colors, glass } = useAppTheme();
  const [focused, setFocused] = useState(false);
  const borderColor = error ? colors.danger : focused ? colors.focus : colors.border;
  const family = mono ? FONTS.mono : lang === 'te' ? FONTS.telugu : FONTS.serif;
  useAnnounce(error);

  return (
    <View style={styles.wrap}>
      {label ? (
        <Text style={[styles.label, { color: colors.text }]}>
          {label}
          {hint ? <Text style={{ color: colors.muted, fontFamily: FONTS.serif }}> {hint}</Text> : null}
        </Text>
      ) : null}
      <TextInput
        {...rest}
        editable={editable}
        multiline={multiline}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        placeholderTextColor={colors.muted}
        accessibilityLabel={rest.accessibilityLabel ?? label}
        accessibilityHint={rest.accessibilityHint ?? error ?? helper}
        style={[
          styles.input,
          {
            backgroundColor: glass.solid,
            borderColor,
            color: colors.text,
            fontFamily: family,
            opacity: editable ? 1 : 0.6,
          },
          focused && { borderWidth: 1.5 },
          multiline && styles.multiline,
          style,
        ]}
      />
      {error ? (
        <Text accessibilityLiveRegion="polite" style={[styles.under, { color: colors.danger }]}>
          {error}
        </Text>
      ) : helper ? (
        <Text style={[styles.under, { color: colors.muted }]}>{helper}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  label: { fontFamily: FONTS.serifSemiBold, fontSize: 14, lineHeight: 20 },
  input: {
    minHeight: 48,
    paddingHorizontal: SPACE[4],
    paddingVertical: SPACE[3],
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
    fontSize: 16,
    lineHeight: 22,
  },
  multiline: { minHeight: 120, textAlignVertical: 'top' },
  under: { fontFamily: FONTS.serif, fontSize: 13, lineHeight: 18 },
});
