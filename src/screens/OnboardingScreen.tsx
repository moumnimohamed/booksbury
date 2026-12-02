import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Heading } from '@/components/ui/heading';
import { Pressable } from '@/components/ui/pressable';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Text } from '@/components/ui/text';
import { GENRES } from '@/constants/categories';
import { useSettingsStore } from '@/store/settingsStore';

/** Sizes cycle so the bubbles feel loose, like the shapes of the Figma onboarding. Written out in full for Tailwind. */
const BUBBLE_SIZES = ['h-16 px-8', 'h-[52px] px-6', 'h-[72px] px-9', 'h-14 px-7'] as const;
const TILTS = ['-rotate-4', '-rotate-2', 'rotate-0', 'rotate-2', 'rotate-4'] as const;

/**
 * First launch (Figma "Onboarding"): pick favourite genres, which become the
 * rows on Home. Also opened from Profile to change them.
 */
export function OnboardingScreen() {
  const router = useRouter();
  const { edit } = useLocalSearchParams<{ edit?: string }>();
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
    <SafeAreaView className="flex-1 bg-background">
      <Box className="min-h-6 flex-row justify-end px-4">
        {editing ? null : (
          <Button variant="link" size="sm" onPress={() => finish([])}>
            <ButtonText className="text-muted-foreground">Skip</ButtonText>
          </Button>
        )}
      </Box>
      <ScrollView contentContainerClassName="gap-8 px-4 pt-6">
        <Heading size="2xl" className="px-6 text-center font-heading font-normal" accessibilityRole="header">
          Choose your favourite <Heading size="2xl" className="font-heading font-normal text-brand">genres</Heading>
        </Heading>
        <Box className="flex-row flex-wrap justify-center gap-3">
          {GENRES.map((genre, index) => {
            const selected = picked.includes(genre.key);
            const color = selected ? (index % 3 === 0 ? 'bg-brand' : 'bg-primary') : 'bg-secondary';
            return (
              <Pressable
                key={genre.key}
                onPress={() => toggle(genre.key)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected }}
                className={`items-center justify-center rounded-full data-[active=true]:opacity-85 ${BUBBLE_SIZES[index % BUBBLE_SIZES.length]} ${TILTS[index % TILTS.length]} ${color}`}>
                <Text size="lg" className={`font-heading ${selected ? 'text-primary-foreground' : ''}`}>
                  {genre.label}
                </Text>
              </Pressable>
            );
          })}
        </Box>
      </ScrollView>
      <Box className="px-4 pb-4 pt-4">
        <Button size="lg" className="h-12 rounded-full" isDisabled={!editing && picked.length === 0} onPress={() => finish(picked)}>
          <ButtonText>{editing ? 'Save' : picked.length > 0 ? 'Next' : 'Pick at least one'}</ButtonText>
        </Button>
      </Box>
    </SafeAreaView>
  );
}
