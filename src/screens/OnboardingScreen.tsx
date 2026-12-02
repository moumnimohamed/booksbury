import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { Dunkey } from '@/components/mascot/Dunkey';
import { SpeechBubble } from '@/components/mascot/SpeechBubble';
import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Text } from '@/components/ui/Text';
import { GENRES } from '@/constants/categories';
import { useSettingsStore } from '@/store/settingsStore';
import { space } from '@/theme/tokens';

const styles = StyleSheet.create({
  content: { gap: space[5], paddingHorizontal: space[4], paddingTop: space[5], paddingBottom: space[5] },
});

/**
 * First launch: pick favourite genres, which become the rows on Home. Also
 * opened from Profile to change them. Several chips can be yellow here: it is
 * the one multi-select screen of the app.
 */
export const OnboardingScreen = () => {
  const router = useRouter();
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const savedGenres = useSettingsStore((state) => state.favoriteGenres);
  const completeOnboarding = useSettingsStore((state) => state.completeOnboarding);
  const [pickedGenres, setPickedGenres] = useState<string[]>(savedGenres);
  const isEditing = edit === '1';
  const hasPickedGenres = pickedGenres.length > 0;

  const handleToggleGenre = (key: string): void =>
    setPickedGenres((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]));

  const handleFinish = (keys: string[]): void => {
    // Keeps the order of the genre list, not the order of taps.
    completeOnboarding(GENRES.map((genre) => genre.key).filter((key) => keys.includes(key)));
    if (isEditing && router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const finishLabel = (): string => {
    if (isEditing) return 'Save';
    return hasPickedGenres ? 'Next' : 'Pick at least one';
  };

  return (
    <Screen header={isEditing ? <ScreenHeader leading="back" /> : undefined}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Text variant="display" accessibilityRole="header">
          Choose your favourite genres
        </Text>
        <Box row align="center" gap={3}>
          <Dunkey mood={hasPickedGenres ? 'cheer' : 'happy'} />
          <Box flex>
            <SpeechBubble text={hasPickedGenres ? 'Mzyan! Good taste.' : 'Yalla! Pick your genres.'} />
          </Box>
        </Box>
        <Box row wrap gap={3}>
          {GENRES.map((genre) => (
            <Chip key={genre.key} label={genre.label} active={pickedGenres.includes(genre.key)} onPress={() => handleToggleGenre(genre.key)} />
          ))}
        </Box>
      </ScrollView>
      <Box gap={2} px={4} pt={3} pb={4}>
        <Button variant="primary" label={finishLabel()} full disabled={!isEditing && !hasPickedGenres} onPress={() => handleFinish(pickedGenres)} />
        {!isEditing && <Button variant="ghost" label="Skip" full onPress={() => handleFinish([])} />}
      </Box>
    </Screen>
  );
};
