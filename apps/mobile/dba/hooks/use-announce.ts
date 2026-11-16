import { useEffect } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/**
 * iOS has no live regions, so `accessibilityLiveRegion` only works on Android.
 * This speaks `message` through VoiceOver when it appears or changes; Android
 * keeps using the live region on the element itself, so nothing is said twice.
 */
export function useAnnounce(message: string | null | undefined) {
  useEffect(() => {
    if (!message || Platform.OS !== 'ios') return;
    AccessibilityInfo.announceForAccessibilityWithOptions(message, { queue: true });
  }, [message]);
}
