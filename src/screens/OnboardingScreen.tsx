import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { GENRES } from '@/constants/categories';
import { useSettingsStore } from '@/store/settingsStore';
import { useTheme } from '@/theme';

/** Sizes cycle so the bubbles feel loose, like the shapes of the Figma onboarding. */
const BUBBLE_SIZES = [
  { height: 64, paddingHorizontal: 30 },
  { height: 52, paddingHorizontal: 22 },
  { height: 72, paddingHorizontal: 34 },
  { height: 56, paddingHorizontal: 26 },
] as const;

/**
 * First launch (Figma "Onboarding"): pick favourite genres, which become the
 * rows on Home. Also opened from Profile to change them.
 */
export function OnboardingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const { colors, radius, spacing } = useTheme();
  const saved = useSettingsStore((state) => state.favoriteGenres);
  const completeOnboarding = useSettingsStore((state) => state.completeOnboarding);
  const [picked, setPicked] = useState<string[]>(saved);
  const editing = edit === '1';

  const toggle = (key: string): void =>
    setPicked((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]));

  const finish = (keys: string[]): void => {
    // Keeps the order of the genre list, not the order of taps.
    completeOnboarding(GENRES.map((genre) => genre.key).filter((key) => keys.includes(key)));
    if (editing && router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  return (
    <Screen style={{ paddingBottom: insets.bottom + spacing.lg }}>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: spacing.screen, minHeight: 24 }}>
        {editing ? null : (
          <Pressable onPress={() => finish([])} hitSlop={12} accessibilityRole="button">
            <AppText variant="body" color="textSecondary">
              Skip
            </AppText>
          </Pressable>
        )}
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.screen, paddingTop: spacing.xl, gap: spacing.xxl }}>
        <AppText variant="display" align="center" accessibilityRole="header" style={{ paddingHorizontal: spacing.xl }}>
          Choose your favourite{' '}
          <AppText variant="display" color="accent">
            genres
          </AppText>
        </AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.md }}>
          {GENRES.map((genre, index) => {
            const selected = picked.includes(genre.key);
            const size = BUBBLE_SIZES[index % BUBBLE_SIZES.length];
            return (
              <Pressable
                key={genre.key}
                onPress={() => toggle(genre.key)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected }}
                style={({ pressed }) => ({
                  height: size.height,
                  paddingHorizontal: size.paddingHorizontal,
                  borderRadius: radius.pill,
                  backgroundColor: selected ? (index % 3 === 0 ? colors.accent : colors.primary) : colors.surface,
                  alignItems: 'center',
                  justifyContent: 'center',
                  transform: [{ rotate: `${((index % 5) - 2) * 2}deg` }],
                  opacity: pressed ? 0.85 : 1,
                })}>
                <AppText variant="subheading" color={selected ? 'textOnPrimary' : 'textPrimary'}>
                  {genre.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      <View style={{ paddingHorizontal: spacing.screen, paddingTop: spacing.lg }}>
        <Button
          label={editing ? 'Save' : picked.length > 0 ? 'Next' : 'Pick at least one'}
          disabled={!editing && picked.length === 0}
          onPress={() => finish(picked)}
        />
      </View>
    </Screen>
  );
}
