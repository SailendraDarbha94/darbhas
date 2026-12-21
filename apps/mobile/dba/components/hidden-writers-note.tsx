import { useRouter, type Href } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useAppTheme } from '@/hooks/use-app-theme';
import { usePreferences } from '@/src/PreferencesProvider';

/**
 * The line under a list that has writers filtered out of it: says so, and leads
 * to Settings, where they can be shown again. Renders nothing when no one is hidden.
 */
export function HiddenWritersNote() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { hiddenWriters } = usePreferences();
  const count = hiddenWriters.length;
  if (count === 0) return null;

  const summary = count === 1 ? '1 writer is hidden on this phone.' : `${count} writers are hidden on this phone.`;
  return (
    <Pressable
      onPress={() => router.navigate('/settings' as Href)}
      accessibilityRole="link"
      accessibilityLabel={`${summary} Manage in Settings`}
      hitSlop={8}
      style={({ pressed }) => [styles.hit, { opacity: pressed ? 0.6 : 1 }]}
    >
      <ThemedText type="muted" style={styles.text}>
        {summary}{' '}
        <ThemedText type="muted" color={colors.accent} style={[styles.text, styles.link]}>
          Manage in Settings
        </ThemedText>
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: { alignSelf: 'center', minHeight: 44, justifyContent: 'center' },
  text: { fontSize: 13, lineHeight: 18, textAlign: 'center' },
  link: { textDecorationLine: 'underline' },
});
