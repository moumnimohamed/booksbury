// WHATWG URL for youtubei.js: the built-in React Native URL joins and parses with regular expressions.
import 'react-native-url-polyfill/auto';
// Per-weight entry points, so only the font files in use are bundled.
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { AtkinsonHyperlegible_400Regular } from '@expo-google-fonts/atkinson-hyperlegible/400Regular';
import { DMSerifDisplay_400Regular } from '@expo-google-fonts/dm-serif-display/400Regular';
import { Literata_400Regular } from '@expo-google-fonts/literata/400Regular';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { useAppBootstrap } from '@/hooks/useAppBootstrap';
import { ThemeProvider, useTheme } from '@/theme';

void SplashScreen.preventAutoHideAsync();

const bookId = ({ params }: { params?: Record<string, unknown> }): string | undefined =>
  typeof params?.id === 'string' ? params.id : undefined;

/** Full-screen page that slides up from the bottom and closes with a downward swipe. */
const slideUp = {
  animation: 'slide_from_bottom',
  gestureEnabled: true,
  gestureDirection: 'vertical',
  fullScreenGestureEnabled: true,
} as const;

function RootNavigator() {
  const { colors, isDark } = useTheme();

  return (
    <>
      {/* Light status bar text on the dark theme, dark text otherwise. */}
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="onboarding" options={{ animation: 'fade' }} dangerouslySingular />
      {/* One screen per book: tapping twice, or opening the same book again, never stacks a copy. */}
      <Stack.Screen name="book/[id]/index" getId={bookId} />
      <Stack.Screen name="book/[id]/read" getId={bookId} />
      <Stack.Screen name="book/[id]/about" getId={bookId} />
      <Stack.Screen name="book/[id]/audio" getId={bookId} />
      <Stack.Screen name="book/[id]/edit-chapters" getId={bookId} />
      {/* Spotify-style "Now playing": slides up full screen, swipe down (iOS) or back (Android) to close. */}
      <Stack.Screen name="player" options={slideUp} dangerouslySingular />
      <Stack.Screen name="study" options={slideUp} dangerouslySingular />
      <Stack.Screen name="import" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} dangerouslySingular />
      <Stack.Screen name="flashcard" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} dangerouslySingular />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  // The keys are the family names referenced by the theme typography.
  const [fontsLoaded, fontError] = useFonts({
    DMSerifDisplay_400Regular,
    DMSans_400Regular,
    DMSans_500Medium,
    Literata_400Regular,
    AtkinsonHyperlegible_400Regular,
  });
  const dataReady = useAppBootstrap();
  const ready = (fontsLoaded || fontError !== null) && dataReady;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    // Required once at the root for gestures such as swipe to delete.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <RootNavigator />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
