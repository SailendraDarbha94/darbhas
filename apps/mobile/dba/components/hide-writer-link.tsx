import { Alert, Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { SPACE, type WriterPalette } from '@/constants/theme';
import { usePreferences } from '@/src/PreferencesProvider';
import { useToast } from '@/src/ToastProvider';

/**
 * "Hide this writer": the reader's own block. It lives on the device, so nothing
 * is sent anywhere and nobody is told. The writer's work drops out of the feed and
 * the gallery; their page still opens from a direct link, where this same link
 * reads "Show this writer again". Settings lists everyone hidden.
 */
export function HideWriterLink({
  slug,
  name,
  palette,
  onHidden,
}: {
  slug: string;
  name: string;
  palette: WriterPalette;
  /** Called once the writer is hidden, e.g. to leave their page. */
  onHidden?: () => void;
}) {
  const { isHidden, hideWriter, showWriter } = usePreferences();
  const toast = useToast();
  const hidden = isHidden(slug);

  const hide = () => {
    Alert.alert(
      `Hide ${name}?`,
      'Their writing will stop appearing in your feed and in Writers on this phone. You can show them again in Settings.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Hide',
          style: 'destructive',
          onPress: () => {
            hideWriter(slug, name);
            toast.success(`${name} is hidden on this phone.`, { label: 'Undo', onPress: () => showWriter(slug) });
            onHidden?.();
          },
        },
      ],
    );
  };

  const show = () => {
    showWriter(slug);
    toast.success(`${name} is back in your feed.`);
  };

  return (
    <Pressable
      onPress={hidden ? show : hide}
      accessibilityRole="button"
      accessibilityLabel={hidden ? `Show ${name} again` : `Hide ${name}`}
      accessibilityHint={hidden ? undefined : 'Stops their writing appearing on this phone'}
      hitSlop={8}
      style={({ pressed }) => [styles.hit, { opacity: pressed ? 0.6 : 1 }]}
    >
      <ThemedText color={palette.muted} style={styles.text}>
        {hidden ? 'Show this writer again' : 'Hide this writer'}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: SPACE[3] },
  text: { fontSize: 14, lineHeight: 20, textAlign: 'center', textDecorationLine: 'underline' },
});
