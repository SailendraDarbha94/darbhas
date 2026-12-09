/**
 * Design tokens for the Darbha app — the website's Liquid Glass system
 * carried to native. Two layers:
 *
 *  • App theme (`buildTheme`): the chrome — Home, Writers, Studio, Settings.
 *    Light/dark follows the phone (or the reader's override) and one of three
 *    accents, chosen in Settings, tints the ground, headers and controls.
 *
 *  • Writer palettes (`paletteFor`): a writer's own pages render in their
 *    site's preset, exactly as on the web — the writer, not the reader,
 *    chooses those colours.
 */
import { Platform } from 'react-native';

import type { AccentName } from '@/lib/prefs';
import type { TenantTheme, ThemePreset } from '@/lib/types';

export type Scheme = 'light' | 'dark';

/** Registered with expo-font in the root layout; use these names in styles. */
export const FONTS = {
  /** Fraunces — the site's serif. Display and body alike, like the web. */
  serif: 'Fraunces_400Regular',
  serifItalic: 'Fraunces_400Regular_Italic',
  serifMedium: 'Fraunces_500Medium',
  serifSemiBold: 'Fraunces_600SemiBold',
  serifSemiBoldItalic: 'Fraunces_600SemiBold_Italic',
  serifBold: 'Fraunces_700Bold',
  /** Noto Serif Telugu — Telugu text, whatever else is chosen. */
  telugu: 'NotoSerifTelugu_400Regular',
  teluguSemiBold: 'NotoSerifTelugu_600SemiBold',
  teluguBold: 'NotoSerifTelugu_700Bold',
  mono: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }) as string,
} as const;

/** Font for a piece of text in a given language. */
export function fontFor(lang: string | undefined, weight: 'regular' | 'semibold' | 'bold' = 'regular') {
  if (lang === 'te') {
    return weight === 'bold' ? FONTS.teluguBold : weight === 'semibold' ? FONTS.teluguSemiBold : FONTS.telugu;
  }
  return weight === 'bold' ? FONTS.serifBold : weight === 'semibold' ? FONTS.serifSemiBold : FONTS.serif;
}

export const SPACE = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40 } as const;
export const RADIUS = { sm: 10, md: 16, lg: 20, xl: 24, pill: 999 } as const;
export const MOTION = { fast: 120, base: 200, slow: 320 } as const;

/** Type scale: [fontSize, lineHeight]. */
export const TYPE = {
  xs: [12, 16],
  sm: [14, 20],
  base: [16, 24],
  lg: [18, 26],
  xl: [22, 28],
  '2xl': [28, 34],
  '3xl': [36, 42],
} as const;

export interface GlassTokens {
  /** Translucent fill over the blur (iOS). */
  surface: string;
  /** Opaque stand-in on Android, where there is no backdrop blur. */
  solid: string;
  border: string;
  highlight: string;
  tint: 'light' | 'dark';
  /** Drop shadow under a card, in CSS `box-shadow` syntax (iOS). */
  shadow: string;
  /** Full-bleed ground behind everything, top-left → bottom-right. */
  gradient: readonly [string, string, string];
  /** Accent header gradient. */
  headerGradient: readonly [string, string, string];
}

/**
 * The website's layered glass shadow, tuned for the phone: a hairline contact
 * shadow plus a soft drop, warm-tinted by day. Drawn with `boxShadow`, which
 * (unlike `shadowOpacity`) isn't cut off by a card's `overflow: 'hidden'` and
 * isn't painted behind its translucent fill.
 */
const GLASS_SHADOW = {
  light: '0 1px 2px rgba(70,45,25,0.06), 0 12px 28px rgba(70,45,25,0.14)',
  dark: '0 1px 2px rgba(0,0,0,0.35), 0 12px 28px rgba(0,0,0,0.45)',
} as const;

export interface AppColors {
  bg: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  /** Text on an accent-filled control. */
  onAccent: string;
  /** Accent at low alpha — chips, selected rows. */
  accentSoft: string;
  border: string;
  danger: string;
  success: string;
  focus: string;
}

export interface AppTheme {
  scheme: Scheme;
  accentName: AccentName;
  colors: AppColors;
  glass: GlassTokens;
}

interface AccentSpec {
  label: string;
  light: string;
  dark: string;
  /** Ground gradients, light and dark. */
  groundLight: readonly [string, string, string];
  groundDark: readonly [string, string, string];
  headerLight: readonly [string, string, string];
  headerDark: readonly [string, string, string];
  /** Opaque Android card fills, matching the translucent stack's composite. */
  solidLight: string;
  solidDark: string;
}

export const ACCENTS: Record<AccentName, AccentSpec> = {
  bronze: {
    label: 'Bronze',
    // Deeper than the website's #b0713b, which is under 4:1 against white and the
    // cards. Writers' ivory pages keep the web's colour via WRITER_PALETTES.
    light: '#8f5a2c',
    dark: '#d9a06a',
    groundLight: ['#fcf6ec', '#f6e7d2', '#efd9bd'],
    groundDark: ['#241a12', '#1a130e', '#120d09'],
    headerLight: ['#c9833f', '#b0713b', '#8f5a2c'],
    headerDark: ['#4a2f1b', '#3a2416', '#241509'],
    solidLight: '#fbf6ee',
    solidDark: '#2a2019',
  },
  sage: {
    label: 'Sage',
    light: '#3f6f4f',
    dark: '#8cba9b',
    groundLight: ['#f5f8f2', '#e7f0e3', '#d7e7d4'],
    groundDark: ['#15201a', '#101814', '#0a110d'],
    headerLight: ['#4f8460', '#3f6f4f', '#2f5a3d'],
    headerDark: ['#23402e', '#1b3224', '#122218'],
    solidLight: '#f6f9f4',
    solidDark: '#1c2721',
  },
  plum: {
    label: 'Plum',
    light: '#7d4a8d',
    dark: '#c39ad0',
    groundLight: ['#f8f3fa', '#ede1f1', '#e0cfe8'],
    groundDark: ['#1e1424', '#160f1b', '#0f0a13'],
    headerLight: ['#9562a6', '#7d4a8d', '#633a71'],
    headerDark: ['#3d2546', '#2f1c36', '#1f1224'],
    solidLight: '#f9f5fa',
    solidDark: '#261c2c',
  },
};

export const ACCENT_NAMES: AccentName[] = ['bronze', 'sage', 'plum'];

export function buildTheme(scheme: Scheme, accentName: AccentName): AppTheme {
  const a = ACCENTS[accentName];
  const dark = scheme === 'dark';
  const accent = dark ? a.dark : a.light;
  return {
    scheme,
    accentName,
    colors: dark
      ? {
          bg: a.groundDark[1],
          surface: a.solidDark,
          text: '#f1ece4',
          muted: '#a79d91',
          accent,
          onAccent: '#1a130e',
          accentSoft: `${accent}29`,
          border: 'rgba(255,255,255,0.14)',
          danger: '#e08a7a',
          success: '#8cc4a0',
          focus: accent,
        }
      : {
          bg: a.groundLight[1],
          surface: '#ffffff',
          text: '#2b2620',
          muted: '#7d7468',
          accent,
          onAccent: '#ffffff',
          accentSoft: `${accent}1f`,
          border: 'rgba(43,38,32,0.14)',
          danger: '#a8503a',
          success: '#3f6f4f',
          focus: accent,
        },
    glass: dark
      ? {
          surface: 'rgba(255,255,255,0.07)',
          solid: a.solidDark,
          border: 'rgba(255,255,255,0.14)',
          highlight: 'rgba(255,255,255,0.2)',
          tint: 'dark',
          shadow: GLASS_SHADOW.dark,
          gradient: a.groundDark,
          headerGradient: a.headerDark,
        }
      : {
          surface: 'rgba(255,255,255,0.55)',
          solid: a.solidLight,
          border: 'rgba(255,255,255,0.6)',
          highlight: 'rgba(255,255,255,0.9)',
          tint: 'light',
          shadow: GLASS_SHADOW.light,
          gradient: a.groundLight,
          headerGradient: a.headerLight,
        },
  };
}

/* ------------------------------------------------------------------ */
/* Writer palettes — the five website presets, ported from packages/ui */
/* ------------------------------------------------------------------ */

export interface WriterPalette {
  preset: ThemePreset;
  bg: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  /** Gradient pair used on gallery cards. */
  gradient: readonly [string, string];
  dark: boolean;
  /** 3-stop approximation of the site's layered ground. */
  ground: readonly [string, string, string];
  glass: Pick<GlassTokens, 'surface' | 'solid' | 'border' | 'highlight' | 'tint' | 'shadow'>;
}

const LIGHT_GLASS = {
  surface: 'rgba(255,255,255,0.55)',
  border: 'rgba(255,255,255,0.6)',
  highlight: 'rgba(255,255,255,0.9)',
  tint: 'light' as const,
  shadow: GLASS_SHADOW.light,
};
const DARK_GLASS = {
  surface: 'rgba(255,255,255,0.06)',
  border: 'rgba(255,255,255,0.14)',
  highlight: 'rgba(255,255,255,0.2)',
  tint: 'dark' as const,
  shadow: GLASS_SHADOW.dark,
};

export const WRITER_PALETTES: Record<ThemePreset, WriterPalette> = {
  ivory: {
    preset: 'ivory',
    bg: '#faf7f0',
    surface: '#ffffff',
    text: '#2b2620',
    muted: '#7d7468',
    accent: '#b0713b',
    gradient: ['#f5ead8', '#e8d5b5'],
    dark: false,
    ground: ['#fcf6ec', '#f6e7d2', '#efd9bd'],
    glass: { ...LIGHT_GLASS, solid: '#fbf6ee' },
  },
  ink: {
    preset: 'ink',
    bg: '#12141c',
    surface: '#1c1f2a',
    text: '#e8e6df',
    muted: '#8f92a1',
    accent: '#d4a531',
    gradient: ['#232738', '#101320'],
    dark: true,
    ground: ['#15171f', '#10121b', '#0b0d15'],
    glass: { ...DARK_GLASS, solid: '#1e212c' },
  },
  sage: {
    preset: 'sage',
    bg: '#f2f5ef',
    surface: '#ffffff',
    text: '#26302a',
    muted: '#6d7a70',
    accent: '#3f6f4f',
    gradient: ['#dcead9', '#b9d0b6'],
    dark: false,
    ground: ['#f5f8f2', '#e7f0e3', '#d7e7d4'],
    glass: { ...LIGHT_GLASS, solid: '#f6f9f4' },
  },
  sand: {
    preset: 'sand',
    bg: '#fbf5ec',
    surface: '#ffffff',
    text: '#33291d',
    muted: '#87796a',
    accent: '#c26a3f',
    gradient: ['#f6e3c8', '#e9c9a0'],
    dark: false,
    ground: ['#fcf4e8', '#f6e2c9', '#eecfaa'],
    glass: { ...LIGHT_GLASS, solid: '#fbf4ea' },
  },
  plum: {
    preset: 'plum',
    bg: '#f8f4f9',
    surface: '#ffffff',
    text: '#2e2233',
    muted: '#7c6f85',
    accent: '#7d4a8d',
    gradient: ['#ead9f0', '#cfb2da'],
    dark: false,
    ground: ['#f8f3fa', '#ede1f1', '#e0cfe8'],
    glass: { ...LIGHT_GLASS, solid: '#f9f5fa' },
  },
};

export function paletteFor(theme: TenantTheme | null | undefined): WriterPalette {
  const base = WRITER_PALETTES[theme?.preset ?? 'ivory'] ?? WRITER_PALETTES.ivory;
  return theme?.accent ? { ...base, accent: theme.accent } : base;
}

/* ------------------------------------------------------------------ */
/* Night cards — a writer's card on the app's own dark screens         */
/* ------------------------------------------------------------------ */

/**
 * The light presets after dark: the same hue, deep enough to sit on the app's
 * dark ground instead of glowing on it. Text, muted and accent all clear 4.5:1
 * on the card. Ink is dark already and needs no entry.
 */
const NIGHT_CARDS: Record<
  Exclude<ThemePreset, 'ink'>,
  Pick<WriterPalette, 'gradient' | 'accent' | 'text' | 'muted'> & { solid: string }
> = {
  ivory: { gradient: ['#45311f', '#35261a'], accent: '#d9a06a', text: '#f3ece2', muted: '#b5a797', solid: '#33261c' },
  sage: { gradient: ['#2b4435', '#203529'], accent: '#8cba9b', text: '#eaf0ea', muted: '#a3b3a7', solid: '#22362b' },
  sand: { gradient: ['#4c3023', '#3a251c'], accent: '#e59c74', text: '#f5ece1', muted: '#bba797', solid: '#38261d' },
  plum: { gradient: ['#3f2b49', '#2f2037'], accent: '#c8a0d6', text: '#f0e9f3', muted: '#b0a3b8', solid: '#2f2138' },
};

const HEX6 = /^#[0-9a-f]{6}$/i;
const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** `hex`, lightened only as far as it takes to read (4.5:1) on `onHex`. */
function readableOn(hex: string, onHex: string): string {
  if (!HEX6.test(hex)) return hex;
  const ground = luminance(onHex);
  const from = channels(hex);
  let out = hex;
  for (let t = 0.1; (luminance(out) + 0.05) / (ground + 0.05) < 4.5 && t <= 1; t += 0.1) {
    out = `#${from.map((v) => Math.round(v + (255 - v) * t).toString(16).padStart(2, '0')).join('')}`;
  }
  return out;
}

/**
 * The palette for a writer's card on one of the app's own screens (Home feed,
 * Writers gallery): their preset by day, its night variant when the app is
 * dark. Only the tokens a card reads change. A writer's own pages always use
 * `paletteFor`: there the writer, not the reader's appearance, picks the colours.
 */
export function cardPaletteFor(theme: TenantTheme | null | undefined, scheme: Scheme): WriterPalette {
  const day = paletteFor(theme);
  if (scheme === 'light' || day.preset === 'ink') return day;
  const night = NIGHT_CARDS[day.preset];
  return {
    ...day,
    text: night.text,
    muted: night.muted,
    accent: theme?.accent ? readableOn(theme.accent, night.gradient[0]) : night.accent,
    gradient: night.gradient,
    dark: true,
    glass: { ...DARK_GLASS, solid: night.solid },
  };
}
