import 'react-native-url-polyfill/auto';

import {
  Fraunces_400Regular,
  Fraunces_400Regular_Italic,
  Fraunces_500Medium,
  Fraunces_600SemiBold,
  Fraunces_600SemiBold_Italic,
  Fraunces_700Bold,
} from '@expo-google-fonts/fraunces';
import {
  NotoSerifTelugu_400Regular,
  NotoSerifTelugu_600SemiBold,
  NotoSerifTelugu_700Bold,
} from '@expo-google-fonts/noto-serif-telugu';
import { useFonts } from 'expo-font';
// SDK 56+: expo-router vendors react-navigation; theming comes from expo-router itself.
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import 'react-native-reanimated';

import { useAppTheme } from '@/hooks/use-app-theme';
import { PreferencesProvider, usePreferences } from '@/src/PreferencesProvider';
import { SessionProvider } from '@/src/SessionProvider';
import { ToastProvider } from '@/src/ToastProvider';

export const unstable_settings = {
  anchor: '(tabs)',
};

SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 400, fade: true });

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Fraunces_400Regular,
    Fraunces_400Regular_Italic,
    Fraunces_500Medium,
    Fraunces_600SemiBold,
    Fraunces_600SemiBold_Italic,
    Fraunces_700Bold,
    NotoSerifTelugu_400Regular,
    NotoSerifTelugu_600SemiBold,
    NotoSerifTelugu_700Bold,
  });

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <PreferencesProvider>
      <SessionProvider>
        <Themed />
      </SessionProvider>
    </PreferencesProvider>
  );
}

/** Below the preferences provider so the navigation theme can follow the chosen appearance. */
function Themed() {
  const { ready } = usePreferences();
  const theme = useAppTheme();

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  const base = theme.scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: theme.colors.accent,
      background: theme.colors.bg,
      card: theme.colors.surface,
      text: theme.colors.text,
      border: theme.colors.border,
    },
  };

  return (
    <ThemeProvider value={navTheme}>
      <ToastProvider>
        {/* First, so it is the base of the status-bar stack: a writer's page
            mounts its own on top, for glyphs that contrast with their ground. */}
        <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.bg } }}>
          {/* Writers' pages and works live inside the Home and Writers tabs, under the tab bar. */}
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="apply" options={{ presentation: 'modal' }} />
        </Stack>
      </ToastProvider>
    </ThemeProvider>
  );
}
