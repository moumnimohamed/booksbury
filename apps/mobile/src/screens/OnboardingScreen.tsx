import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { Dunkey } from '@/components/mascot/Dunkey';
import { SpeechBubble } from '@/components/mascot/SpeechBubble';
import { AccountPage } from '@/components/onboarding/AccountPage';
import { ExtensionPage } from '@/components/onboarding/ExtensionPage';
import { GenresPage } from '@/components/onboarding/GenresPage';
import { OnboardingPager, type PagerPage } from '@/components/onboarding/OnboardingPager';
import { PictureSuperiorityPage } from '@/components/onboarding/PictureSuperiorityPage';
import { PicturesPage } from '@/components/onboarding/PicturesPage';
import { ProgressPage } from '@/components/onboarding/ProgressPage';
import { WelcomePage } from '@/components/onboarding/WelcomePage';
import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { GENRES } from '@/constants/categories';
import { useLearnerName } from '@/hooks/useLearnerName';
import { useSettingsStore } from '@/store/settingsStore';
import { warmUpSuggestionCovers } from '@/store/suggestionCoverStore';
import { space } from '@/theme/tokens';
import { cheer } from '@/utils/learnerName';

import { ConnectAiForm } from './ConnectAiForm';
import { ConnectAiList } from './ConnectAiList';

const styles = StyleSheet.create({
  content: { gap: space[5], paddingHorizontal: space[4], paddingTop: space[5], paddingBottom: space[5] },
});

/**
 * First launch, as one book of pages: welcome, the picture superiority
 * effect, the Chrome extension, progress, then the account, the favourite
 * genres (the rows on Home) and the AIs that paint pictures. Opened from
 * Profile, it only edits the genres.
 */
export const OnboardingScreen = () => {
  const router = useRouter();
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const isEditing = edit === '1';
  const learnerName = useLearnerName();
  const savedGenres = useSettingsStore((state) => state.favoriteGenres);
  const completeOnboarding = useSettingsStore((state) => state.completeOnboarding);
  const [pickedGenres, setPickedGenres] = useState<string[]>(savedGenres);
  const [connectingAiId, setConnectingAiId] = useState<string | null>(null);
  const hasPickedGenres = pickedGenres.length > 0;

  const handleToggleGenre = (key: string): void =>
    setPickedGenres((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]));

  /** Keeps the order of the genre list, not the order of taps. */
  const orderedGenres = (keys: string[]): string[] => GENRES.map((genre) => genre.key).filter((key) => keys.includes(key));

  const handleSaveGenres = (): void => {
    completeOnboarding(orderedGenres(pickedGenres));
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const handleFinish = (): void => {
    completeOnboarding(orderedGenres(pickedGenres));
    void warmUpSuggestionCovers();
    router.replace('/');
  };

  if (isEditing) {
    return (
      <Screen header={<ScreenHeader leading="back" />}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <Box gap={2}>
            <Text variant="display" accessibilityRole="header">
              Choose your favourite genres
            </Text>
            <Text color="inkMuted">Your shelves on Home follow them.</Text>
          </Box>
          <Box row align="center" gap={3}>
            <Dunkey mood={hasPickedGenres ? 'cheer' : 'happy'} />
            <Box flex>
              <SpeechBubble text={hasPickedGenres ? `${cheer('Mzyan', learnerName)} Good taste.` : `${cheer('Yalla', learnerName)} Pick your genres.`} />
            </Box>
          </Box>
          <Box row wrap gap={3}>
            {GENRES.map((genre) => (
              <Chip key={genre.key} label={genre.label} active={pickedGenres.includes(genre.key)} onPress={() => handleToggleGenre(genre.key)} />
            ))}
          </Box>
        </ScrollView>
        <Box px={4} pt={3} pb={4}>
          <Button variant="primary" label="Save" full onPress={handleSaveGenres} />
        </Box>
      </Screen>
    );
  }

  const pages: PagerPage[] = [
    { key: 'welcome', render: (page) => <WelcomePage {...page} /> },
    { key: 'pictures-memory', render: (page) => <PictureSuperiorityPage {...page} /> },
    { key: 'chrome', render: (page) => <ExtensionPage {...page} /> },
    { key: 'progress', render: (page) => <ProgressPage {...page} /> },
    { key: 'account', render: (page) => <AccountPage {...page} onSignedIn={page.goNext} /> },
    { key: 'genres', render: (page) => <GenresPage {...page} pickedGenres={pickedGenres} onToggleGenre={handleToggleGenre} /> },
    { key: 'ai', render: (page) => <PicturesPage {...page} aiList={<ConnectAiList onSelect={setConnectingAiId} />} /> },
  ];

  return (
    <Screen>
      <OnboardingPager pages={pages} onFinish={handleFinish} />
      <Sheet isOpen={connectingAiId !== null} onClose={() => setConnectingAiId(null)}>
        {!!connectingAiId && <ConnectAiForm key={connectingAiId} aiId={connectingAiId} onDone={() => setConnectingAiId(null)} />}
      </Sheet>
    </Screen>
  );
};
