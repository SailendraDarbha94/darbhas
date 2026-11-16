import { useEffect } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { useAppTheme } from '@/hooks/use-app-theme';

/* Skeletons — faint stand-ins that pulse while a list loads. */

/** Opacity pulse for placeholder cards; a steady half-tone under reduced motion. */
export function usePulse() {
  const reduced = useReducedMotion();
  const opacity = useSharedValue(0.55);
  useEffect(() => {
    if (reduced) {
      opacity.set(0.55);
      return;
    }
    opacity.set(
      withRepeat(withSequence(withTiming(0.9, { duration: 700 }), withTiming(0.45, { duration: 700 })), -1, false),
    );
    return () => {
      cancelAnimation(opacity);
    };
  }, [reduced, opacity]);
  return useAnimatedStyle(() => ({ opacity: opacity.get() }));
}

/** A greyed line of text-to-come. `width` is a fraction of the row (≤ 1) or a size in points. */
export function SkeletonLine({
  width = 1,
  height = 14,
  tone,
  style,
}: {
  width?: number | `${number}%`;
  height?: number;
  /** Text colour of the surface it sits on; drawn at low alpha. */
  tone?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useAppTheme();
  const base = tone ?? colors.text;
  const w = typeof width === 'number' && width <= 1 ? (`${Math.round(width * 100)}%` as `${number}%`) : width;
  return <View style={[{ width: w, height, borderRadius: height / 2, backgroundColor: `${base}1f` }, style]} />;
}
