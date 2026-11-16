import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Haptics from 'expo-haptics';
import { useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { GlassCard } from '@/components/glass-card';
import { FONTS, RADIUS, SPACE, type WriterPalette } from '@/constants/theme';
import { getClaps, sendClaps } from '@/lib/api';
import { ensureReaderId, getStoredReaderId } from '@/lib/prefs';
import { MAX_CLAPS_PER_READER } from '@/lib/types';

/** Taps are batched: one request shortly after the reader stops tapping. */
const FLUSH_MS = 600;
const SIZE = 58;

interface Counts {
  total: number;
  mine: number;
}

function ClapIcon({ filled, color }: { filled: boolean; color: string }) {
  if (Platform.OS === 'ios') {
    return <SymbolView name={filled ? 'hands.clap.fill' : 'hands.clap'} tintColor={color} size={26} weight="regular" />;
  }
  return <MaterialCommunityIcons name="hand-clap" size={26} color={color} />;
}

/**
 * Medium-style applause for a work: tap up to 50 times. Counts update
 * instantly and save in batches of taps; the reader id is created on the
 * first clap only. If the first GET fails the button simply doesn't render.
 *
 * There is no `fetch keepalive` in React Native, so pending taps are
 * flushed when the app goes to the background and when the screen unmounts.
 */
export function ClapButton({ workId, palette }: { workId: string; palette: WriterPalette }) {
  // What the reader sees: server state plus taps not yet confirmed.
  const [view, setView] = useState<Counts | null>(null);
  const [failed, setFailed] = useState(false);
  const [limited, setLimited] = useState(false);
  const [burst, setBurst] = useState(0);
  // Screen-reader announcement, written only when a save settles.
  const [announce, setAnnounce] = useState('');

  const idRef = useRef<string | null>(null);
  const idPromiseRef = useRef<Promise<string> | null>(null);
  const serverRef = useRef<Counts | null>(null);
  const unconfirmedRef = useRef(0); // tapped, not yet reflected in server state
  const queuedRef = useRef(0); // tapped, not yet sent
  const inFlightRef = useRef(false);
  const limitedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reduced = useReducedMotion();
  const rise = useSharedValue(0);
  const bubbleStyle = useAnimatedStyle(() => ({
    opacity: interpolate(rise.get(), [0, 0.2, 1], [0, 1, 0]),
    transform: [
      { translateY: interpolate(rise.get(), [0, 0.2, 1], [4, -8, -28]) },
      { scale: interpolate(rise.get(), [0, 0.2, 1], [0.85, 1, 1]) },
    ],
  }));

  const sync = useCallback(() => {
    const s = serverRef.current;
    if (s) setView({ total: s.total + unconfirmedRef.current, mine: s.mine + unconfirmedRef.current });
  }, []);

  const flush = useCallback(
    async (force = false) => {
      timerRef.current = null;
      const n = queuedRef.current;
      // A leaving reader's final batch may overlap an in-flight one; the
      // server's cap is atomic, so that's safe.
      if (n === 0 || (inFlightRef.current && !force)) return;
      inFlightRef.current = true;
      queuedRef.current = 0;
      try {
        const id = idRef.current ?? (await (idPromiseRef.current ??= ensureReaderId()));
        idRef.current = id;
        const s = await sendClaps(workId, id, n);
        serverRef.current = { total: s.total, mine: s.mine };
        setFailed(false);
        if (s.limited) {
          limitedRef.current = true;
          setLimited(true);
        }
        setAnnounce(
          s.mine >= MAX_CLAPS_PER_READER
            ? `All ${MAX_CLAPS_PER_READER} claps given. Thank you.`
            : s.limited
              ? `Clap limit reached on this network. You clapped ${s.mine}.`
              : `You clapped ${s.mine}. ${s.total} claps in total.`,
        );
      } catch {
        setFailed(true); // these taps are dropped; the count falls back
        setAnnounce("Couldn't save those claps. Try again.");
      } finally {
        unconfirmedRef.current -= n;
        inFlightRef.current = false;
        sync();
        if (queuedRef.current > 0 && !timerRef.current) {
          timerRef.current = setTimeout(() => void flush(), FLUSH_MS);
        }
      }
    },
    [workId, sync],
  );

  // Load the counts whenever the work comes into view: on first show, and when
  // its tab comes back to the front — pages stay mounted in tabs, and the same
  // work can be open in Home and Writers at once, so a copy left behind would
  // otherwise keep its old total and let taps through that the server refuses.
  // Skipped while taps are pending; their own save brings the counts back.
  useFocusEffect(
    useCallback(() => {
      const busy = () => queuedRef.current > 0 || inFlightRef.current || unconfirmedRef.current > 0;
      if (busy()) return;
      let cancelled = false;
      (async () => {
        // Re-read every time: another copy may have created the reader id since.
        const id = await getStoredReaderId();
        if (cancelled) return;
        if (id) idRef.current = id;
        try {
          const s = await getClaps(workId, idRef.current ?? undefined);
          if (cancelled || busy()) return;
          serverRef.current = { total: s.total, mine: s.mine };
          limitedRef.current = s.limited;
          setLimited(s.limited);
          sync();
        } catch {
          // API unreachable or work not clappable: render nothing (or keep what's shown).
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [workId, sync]),
  );

  // Don't lose the last few taps when the reader moves on.
  useEffect(() => {
    const flushNow = () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = null;
      void flush(true);
    };
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background' || state === 'inactive') flushNow();
    });
    return () => {
      sub.remove();
      flushNow();
    };
  }, [flush]);

  useEffect(() => {
    if (announce && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(announce);
  }, [announce]);

  function onClap() {
    const s = serverRef.current;
    if (!s || limitedRef.current || s.mine + unconfirmedRef.current >= MAX_CLAPS_PER_READER) return;
    if (!idRef.current && !idPromiseRef.current) {
      idPromiseRef.current = ensureReaderId().then((id) => {
        idRef.current = id;
        return id;
      });
    }
    unconfirmedRef.current += 1;
    queuedRef.current += 1;
    sync();
    setBurst((b) => b + 1);
    if (!reduced) {
      rise.set(0);
      rise.set(withTiming(1, { duration: 900, easing: Easing.out(Easing.quad) }));
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => void flush(), FLUSH_MS);
  }

  if (!view) return null;
  const maxed = view.mine >= MAX_CLAPS_PER_READER;
  const blocked = maxed || limited;
  const clapped = view.mine > 0;

  const status = failed
    ? "Couldn't save those — try again"
    : maxed
      ? `All ${MAX_CLAPS_PER_READER} given — thank you`
      : limited
        ? 'Clap limit reached on this network'
        : clapped
          ? `You clapped ${view.mine}`
          : `Tap to applaud — up to ${MAX_CLAPS_PER_READER}`;

  return (
    <View style={styles.row}>
      <View style={styles.buttonWrap}>
        {burst > 0 && !reduced ? (
          <Animated.View
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no"
            style={[styles.bubble, { backgroundColor: palette.accent }, bubbleStyle]}
          >
            <Text style={[styles.bubbleText, { color: palette.bg }]}>+{view.mine}</Text>
          </Animated.View>
        ) : null}
        <Pressable
          onPress={onClap}
          accessibilityRole="button"
          accessibilityState={{ disabled: blocked }}
          accessibilityLabel={
            maxed
              ? `You've given this work all ${MAX_CLAPS_PER_READER} claps`
              : limited
                ? 'Clap limit reached on this network'
                : `Clap for this work — ${view.mine} of ${MAX_CLAPS_PER_READER} given`
          }
          hitSlop={6}
          style={({ pressed }) => ({ transform: [{ scale: pressed && !blocked ? 0.92 : 1 }] })}
        >
          <GlassCard
            palette={palette}
            style={[styles.button, clapped && { borderColor: palette.accent, borderWidth: 1 }]}
          >
            <ClapIcon filled={clapped} color={palette.accent} />
          </GlassCard>
        </Pressable>
      </View>

      <View style={styles.copy}>
        <Text style={[styles.total, { color: palette.text }]}>
          {view.total.toLocaleString()} {view.total === 1 ? 'clap' : 'claps'}
        </Text>
        <Text style={[styles.status, { color: failed ? palette.accent : palette.muted }]}>{status}</Text>
      </View>

      <Text accessibilityLiveRegion="polite" style={styles.srOnly}>
        {announce}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE[4], paddingVertical: SPACE[2] },
  buttonWrap: { position: 'relative', alignItems: 'center' },
  button: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubble: {
    position: 'absolute',
    bottom: SIZE + 2,
    paddingHorizontal: 9,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
    zIndex: 1,
  },
  bubbleText: { fontFamily: FONTS.serifBold, fontSize: 13, lineHeight: 18 },
  copy: { gap: 2 },
  total: { fontFamily: FONTS.serifSemiBold, fontSize: 17, lineHeight: 23 },
  status: { fontFamily: FONTS.serif, fontSize: 13, lineHeight: 18 },
  srOnly: { position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden' },
});
