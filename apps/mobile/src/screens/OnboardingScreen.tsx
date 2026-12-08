import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';

import { Dunkey } from '@/components/mascot/Dunkey';
import { SpeechBubble } from '@/components/mascot/SpeechBubble';
import { AccountPage } from '@/components/onboarding/AccountPage';
import { ExtensionPage } from '@/components/onboarding/ExtensionPage';
import { GenresPage } from '@/components/onboarding/GenresPage';
import { LanguagePage } from '@/components/onboarding/LanguagePage';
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
import { genreKeysIn, genreLabelKey, genresFor } from '@/constants/categories';
import { useLearnerName } from '@/hooks/useLearnerName';
import { followLanguageDirection } from '@/services/app/languageSwitch';
import { needsDirectionChange } from '@/services/app/layoutDirection';
import { useSettingsStore } from '@/store/settingsStore';
import { warmUpSuggestionCovers } from '@/store/suggestionCoverStore';
import { space } from '@/theme/tokens';

import { ConnectAiForm } from './ConnectAiForm';
import { ConnectAiList } from './ConnectAiList';

const styles = StyleSheet.create({
  content: { gap: space[5], paddingHorizontal: space[4], paddingTop: space[5], paddingBottom: space[5] },
});

/** Where the language page sits in the pager: second, right after the welcome. */
const LANGUAGE_PAGE = 1;

/**
 * First launch, as one book of pages: welcome, the language to learn, the picture superiority
 * effect, the Chrome extension, progress, then the account, the favourite
 * genres (the rows on Home) and the AIs that paint pictures. Opened from
 * Profile, it only edits the genres.
 */
export const OnboardingScreen = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const isEditing = edit === '1';
  const learnerName = useLearnerName();
  const savedGenres = useSettingsStore((state) => state.favoriteGenres);
  const completeOnboarding = useSettingsStore((state) => state.completeOnboarding);
  const language = useSettingsStore((state) => state.language);
  const resumeIndex = useSettingsStore((state) => state.onboardingResumeIndex);
  const setOnboardingResumeIndex = useSettingsStore((state) => state.setOnboardingResumeIndex);
  // Read once: the pager opens there, then the saved index is cleared below.
  const [initialIndex] = useState(resumeIndex ?? 0);
  const [pickedGenres, setPickedGenres] = useState<string[]>(savedGenres);
  const [connectingAiId, setConnectingAiId] = useState<string | null>(null);
  const hasPickedGenres = pickedGenres.length > 0;

  const handleToggleGenre = (key: string): void =>
    setPickedGenres((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]));

  /** Keeps the order of the genre list, not the order of taps. */
  const orderedGenres = (keys: string[]): string[] => genreKeysIn(keys, language);

  const handleSaveGenres = (): void => {
    completeOnboarding(orderedGenres(pickedGenres));
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  useEffect(() => {
    if (resumeIndex !== null) setOnboardingResumeIndex(null);
  }, [resumeIndex, setOnboardingResumeIndex]);

  // Arabic mirrors the layout, which needs a restart. It happens when the learner moves on
  // from the language page, not on each tap there, and the onboarding reopens on the page they went to.
  const handlePageChange = (index: number): void => {
    if (index <= LANGUAGE_PAGE || !needsDirectionChange(language)) return;
    setOnboardingResumeIndex(index);
    void followLanguageDirection(language);
  };

  const handleFinish = (): void => {
    completeOnboarding(orderedGenres(pickedGenres));
    void warmUpSuggestionCovers();
    router.replace('/');
  };

  /** What Dunkey says over the genre chips, with the learner's name when known. */
  const dunkeyLine = (): string => {
    if (hasPickedGenres) return learnerName ? t('onboarding.editGenresPickedNamed', { name: learnerName }) : t('onboarding.editGenresPicked');
    return learnerName ? t('onboarding.editGenresEmptyNamed', { name: learnerName }) : t('onboarding.editGenresEmpty');
  };

  if (isEditing) {
    return (
      <Screen header={<ScreenHeader leading="back" />}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <Box gap={2}>
            <Text variant="display" accessibilityRole="header">
              {t('onboarding.editGenresTitle')}
            </Text>
            <Text color="inkMuted">{t('onboarding.editGenresSubtitle')}</Text>
          </Box>
          <Box row align="center" gap={3}>
            <Dunkey mood={hasPickedGenres ? 'celebrate' : 'happy'} />
            <Box flex>
              <SpeechBubble text={dunkeyLine()} />
            </Box>
          </Box>
          <Box row wrap gap={3}>
            {genresFor(language).map((genre) => (
              <Chip
                key={genre.key}
                label={t(genreLabelKey(genre.key))}
                active={pickedGenres.includes(genre.key)}
                onPress={() => handleToggleGenre(genre.key)}
              />
            ))}
          </Box>
        </ScrollView>
        <Box px={4} pt={3} pb={4}>
          <Button variant="primary" label={t('common.save')} full onPress={handleSaveGenres} />
        </Box>
      </Screen>
    );
  }

  const pages: PagerPage[] = [
    { key: 'welcome', render: (page) => <WelcomePage {...page} /> },
    { key: 'language', render: (page) => <LanguagePage {...page} /> },
    { key: 'pictures-memory', render: (page) => <PictureSuperiorityPage {...page} /> },
    { key: 'chrome', render: (page) => <ExtensionPage {...page} /> },
    { key: 'progress', render: (page) => <ProgressPage {...page} /> },
    { key: 'account', render: (page) => <AccountPage {...page} onSignedIn={page.goNext} /> },
    { key: 'genres', render: (page) => <GenresPage {...page} pickedGenres={pickedGenres} onToggleGenre={handleToggleGenre} /> },
    { key: 'ai', render: (page) => <PicturesPage {...page} aiList={<ConnectAiList onSelect={setConnectingAiId} />} /> },
  ];

  return (
    <Screen>
      <OnboardingPager pages={pages} initialIndex={initialIndex} onPageChange={handlePageChange} onFinish={handleFinish} />
      <Sheet isOpen={connectingAiId !== null} onClose={() => setConnectingAiId(null)}>
        {!!connectingAiId && <ConnectAiForm key={connectingAiId} aiId={connectingAiId} onDone={() => setConnectingAiId(null)} />}
      </Sheet>
    </Screen>
  );
};
