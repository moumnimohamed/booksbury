// WHATWG URL for youtubei.js: the built-in React Native URL joins and parses with regular expressions.
import 'react-native-url-polyfill/auto';
// Per-weight entry points, so only the font files in use are bundled.
import { AtkinsonHyperlegible_400Regular } from '@expo-google-fonts/atkinson-hyperlegible/400Regular';
import { BalooBhaijaan2_500Medium } from '@expo-google-fonts/baloo-bhaijaan-2/500Medium';
import { BalooBhaijaan2_700Bold } from '@expo-google-fonts/baloo-bhaijaan-2/700Bold';
import { BalooBhaijaan2_800ExtraBold } from '@expo-google-fonts/baloo-bhaijaan-2/800ExtraBold';
import { Literata_400Regular } from '@expo-google-fonts/literata/400Regular';
import { Nunito_500Medium } from '@expo-google-fonts/nunito/500Medium';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { SignInSheet } from '@/components/auth/SignInSheet';
import { ToastHost } from '@/components/ui/ToastHost';
import { useAccountSync } from '@/hooks/useAccountSync';
import { useAppBootstrap } from '@/hooks/useAppBootstrap';
import { useLanguageSync } from '@/hooks/useLanguageSync';
import { useNotificationObserver, useReminderSync } from '@/hooks/useReminderSync';
import { useTheme } from '@/hooks/useTheme';
import { bookIdParam } from '@/utils/routeParams';

void SplashScreen.preventAutoHideAsync();

/** Full-screen page that slides up from the bottom and closes with a downward swipe. */
const SLIDE_UP = {
  animation: 'slide_from_bottom',
  gestureEnabled: true,
  gestureDirection: 'vertical',
  fullScreenGestureEnabled: true,
} as const;

const MODAL = { presentation: 'modal', animation: 'slide_from_bottom' } as const;

const RootNavigator = () => {
  const { colors, isDark } = useTheme();
  useLanguageSync();
  // Reads the account session and keeps the flashcards in step with Appwrite.
  useAccountSync();
  // The weekly review reminder, and the screen a tapped notification opens.
  useReminderSync();
  useNotificationObserver();

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {/* Headers are drawn by ScreenHeader, which turns the native one on where iOS 26 has Liquid Glass. */}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surface0 } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" options={{ animation: 'fade' }} dangerouslySingular />
        {/* One screen per book: tapping twice, or opening the same book again, never stacks a copy. */}
        <Stack.Screen name="book/[id]/index" getId={bookIdParam} />
        <Stack.Screen name="book/[id]/about" getId={bookIdParam} />
        <Stack.Screen name="book/[id]/audio" getId={bookIdParam} />
        <Stack.Screen name="book/[id]/edit-chapters" getId={bookIdParam} />
        <Stack.Screen name="read/[id]" getId={bookIdParam} />
        {/* The player of the book in the mini player: slides up, swipe down (iOS) or back (Android) to close. */}
        <Stack.Screen name="player" options={SLIDE_UP} dangerouslySingular />
        <Stack.Screen name="study" options={SLIDE_UP} dangerouslySingular />
        <Stack.Screen name="words-gained" dangerouslySingular />
        <Stack.Screen name="stats" dangerouslySingular />
        <Stack.Screen name="account" dangerouslySingular />
        <Stack.Screen name="import" options={MODAL} dangerouslySingular />
        <Stack.Screen name="import-text" options={MODAL} dangerouslySingular />
        <Stack.Screen name="flashcard" options={MODAL} dangerouslySingular />
      </Stack>
      <SignInSheet />
      <ToastHost />
    </>
  );
};

const RootLayout = () => {
  // The keys are the font family names of src/theme/tokens.ts.
  const [fontsLoaded, fontError] = useFonts({
    Nunito_500Medium,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    BalooBhaijaan2_500Medium,
    BalooBhaijaan2_700Bold,
    BalooBhaijaan2_800ExtraBold,
    Literata_400Regular,
    AtkinsonHyperlegible_400Regular,
  });
  const isDataReady = useAppBootstrap();
  const isAppReady = (fontsLoaded || fontError !== null) && isDataReady;

  useEffect(() => {
    if (isAppReady) void SplashScreen.hideAsync();
  }, [isAppReady]);

  if (!isAppReady) return null;

  return (
    // Required once at the root for gestures such as swipe to delete.
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* Sheets (components/ui/Sheet) open above everything from here. */}
      <BottomSheetModalProvider>
        <RootNavigator />
      </BottomSheetModalProvider>
    </GestureHandlerRootView>
  );
};

export default RootLayout;
