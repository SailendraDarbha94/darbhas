import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FONTS, RADIUS, SPACE } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';

type ToastKind = 'success' | 'error';

export interface ToastAction {
  label: string;
  onPress: () => void;
}

interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
  action?: ToastAction;
}

interface ToastApi {
  success: (message: string, action?: ToastAction) => void;
  error: (message: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const MAX_VISIBLE = 3;
const DURATION: Record<ToastKind, number> = { success: 4500, error: 7000 };

/**
 * Glass toasts, top of screen — the same semantics as the website's:
 * success fades after 4.5s, errors stay 7s, at most three at a time,
 * tap to dismiss, and a success can carry one action.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (kind: ToastKind, message: string, action?: ToastAction) => {
      const id = nextId.current++;
      setToasts((prev) => [...prev, { id, kind, message, action }].slice(-MAX_VISIBLE));
      setTimeout(() => dismiss(id), DURATION[kind]);
    },
    [dismiss],
  );

  const api = useMemo<ToastApi>(
    () => ({
      success: (message, action) => push('success', message, action),
      error: (message) => push('error', message),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <ToastHost toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}

function ToastHost({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: number) => void }) {
  const insets = useSafeAreaInsets();
  const { colors, glass } = useAppTheme();
  if (toasts.length === 0) return null;

  return (
    <View pointerEvents="box-none" style={[styles.host, { top: insets.top + SPACE[2] }]}>
      {toasts.map((toast) => {
        const tone = toast.kind === 'success' ? colors.success : colors.danger;
        return (
          <Animated.View
            key={toast.id}
            entering={FadeInUp.duration(220)}
            exiting={FadeOutUp.duration(160)}
            accessibilityLiveRegion={toast.kind === 'error' ? 'assertive' : 'polite'}
            accessibilityRole="alert"
            style={[
              styles.card,
              { backgroundColor: glass.solid, borderColor: glass.border },
              // boxShadow, not shadowOpacity: the card's overflow: 'hidden' would clip a layer shadow.
              Platform.OS === 'ios' && { boxShadow: glass.shadow },
            ]}
          >
            <View style={[styles.highlight, { backgroundColor: glass.highlight }]} />
            <View style={[styles.wash, { backgroundColor: tone, opacity: 0.08 }]} />
            <View style={[styles.badge, { backgroundColor: tone }]}>
              <Text style={styles.badgeText}>{toast.kind === 'success' ? '✓' : '!'}</Text>
            </View>
            <View style={styles.body}>
              <Text style={[styles.message, { color: colors.text }]}>{toast.message}</Text>
              {toast.action ? (
                <Pressable
                  onPress={() => {
                    toast.action?.onPress();
                    onDismiss(toast.id);
                  }}
                  hitSlop={{ top: 13, bottom: 13, left: 8, right: 8 }}
                  accessibilityRole="button"
                  style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
                >
                  <Text style={[styles.action, { color: colors.accent }]}>{toast.action.label}</Text>
                </Pressable>
              ) : null}
            </View>
            <Pressable
              onPress={() => onDismiss(toast.id)}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Dismiss"
              style={({ pressed }) => [styles.close, { opacity: pressed ? 0.5 : 1 }]}
            >
              <Text style={{ color: colors.muted, fontSize: 18, lineHeight: 20 }}>×</Text>
            </Pressable>
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: SPACE[4],
    right: SPACE[4],
    zIndex: 1000,
    elevation: 1000,
    gap: SPACE[2],
  },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACE[3],
    padding: SPACE[3],
    paddingRight: SPACE[2],
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    // Android only; iOS takes `glass.shadow` as a boxShadow.
    shadowColor: '#000',
    elevation: 8,
  },
  highlight: { position: 'absolute', top: 0, left: 0, right: 0, height: 1 },
  wash: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  badge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  badgeText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  body: { flex: 1, gap: 4 },
  message: { fontFamily: FONTS.serif, fontSize: 15, lineHeight: 21 },
  action: { fontFamily: FONTS.serifSemiBold, fontSize: 14 },
  close: { paddingHorizontal: SPACE[2], paddingVertical: 2 },
});
