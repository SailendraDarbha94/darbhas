import { BlurView } from 'expo-blur';
import { Platform, StyleSheet, View, type ViewProps } from 'react-native';

import { RADIUS, type WriterPalette } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';

export type GlassCardProps = ViewProps & {
  /** Blur strength of the frosted surface (iOS). */
  intensity?: number;
  /** Render in a writer's glass instead of the app's. */
  palette?: WriterPalette;
  /** Standard inner padding; off by default so lists can draw edge-to-edge rows. */
  padded?: boolean;
};

/**
 * Frosted "liquid glass" surface: blur + translucent fill + hairline border
 * + a 1px specular highlight along the top edge.
 *
 * Android gets a solid fill instead: expo-blur only blurs there when given a
 * `blurTarget`, and a translucent card lets its elevation shadow show through
 * as a grey inner frame.
 *
 * The shadow on iOS is a `boxShadow`, not `shadowOpacity`: the card clips its
 * children (`overflow: 'hidden'`), which would clip a layer shadow away with
 * them, and a layer shadow would also show through the translucent fill.
 */
export function GlassCard({
  style,
  children,
  intensity = 40,
  palette,
  padded = false,
  ...rest
}: GlassCardProps) {
  const theme = useAppTheme();
  const glass = palette ? palette.glass : theme.glass;
  const solid = Platform.OS === 'android';

  return (
    <View
      style={[
        styles.card,
        { borderColor: glass.border },
        !solid && { boxShadow: glass.shadow },
        padded && styles.padded,
        style,
      ]}
      {...rest}
    >
      {solid ? null : (
        <BlurView intensity={intensity} tint={glass.tint} style={StyleSheet.absoluteFill} />
      )}
      <View
        style={[StyleSheet.absoluteFill, { backgroundColor: solid ? glass.solid : glass.surface }]}
      />
      <View style={[styles.highlight, { backgroundColor: glass.highlight }]} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    // Android only; iOS takes `glass.shadow` as a boxShadow above.
    shadowColor: '#000',
    elevation: 8,
  },
  padded: { padding: 16 },
  highlight: { position: 'absolute', top: 0, left: 0, right: 0, height: 1 },
});
