import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet } from 'react-native';

import { useAppTheme } from '@/hooks/use-app-theme';

/**
 * Full-bleed ground rendered behind every screen so the glass has colour to
 * refract. Pass `colors` to use a writer's own ground on their pages.
 */
export function GradientBackground({ colors }: { colors?: readonly [string, string, string] }) {
  const { glass } = useAppTheme();
  return (
    <LinearGradient
      colors={colors ?? glass.gradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
    />
  );
}
