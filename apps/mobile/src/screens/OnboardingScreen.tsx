import { useLocalSearchParams, useRouter } from 'expo-router';
import type { LucideIcon } from 'lucide-react-native';
import Headphones from 'lucide-react-native/icons/headphones';
import Highlighter from 'lucide-react-native/icons/highlighter';
import Sparkles from 'lucide-react-native/icons/sparkles';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Dunkey } from '@/components/mascot/Dunkey';
import { SpeechBubble } from '@/components/mascot/SpeechBubble';
import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Icon } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { GENRES } from '@/constants/categories';
import { useTheme } from '@/hooks/useTheme';
import { useLearnerName } from '@/hooks/useLearnerName';
import { useAuthStore } from '@/store/authStore';
import { useSettingsStore } from '@/store/settingsStore';
import { warmUpSuggestionCovers } from '@/store/suggestionCoverStore';
import { radius, space } from '@/theme/tokens';
import { cheer } from '@/utils/learnerName';

import { ConnectAiForm } from './ConnectAiForm';
import { ConnectAiList } from './ConnectAiList';

const styles = StyleSheet.create({
  content: { gap: space[5], paddingHorizontal: space[4], paddingTop: space[5], paddingBottom: space[5] },
  welcome: { flexGrow: 1, justifyContent: 'center', gap: space[6], paddingHorizontal: space[4], paddingVertical: space[6] },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: space[2], paddingTop: space[3] },
  dot: { height: 8, borderRadius: radius.pill },
  picturesHeader: { gap: space[3], paddingHorizontal: space[4], paddingTop: space[5], paddingBottom: space[3] },
  picturesList: { flex: 1 },
});

const WELCOME_DUNKEY = 136;
const DOT = 8;
const ACTIVE_DOT = 24;

type Step = 'welcome' | 'genres' | 'pictures';
const STEPS: readonly Step[] = ['welcome', 'genres', 'pictures'];

/** What Dunkey does, on the welcome step. One line each, no more. */
const PROMISES: readonly { icon: LucideIcon; text: string }[] = [
  { icon: Headphones, text: 'Listen to free classic audiobooks' },
  { icon: Highlighter, text: 'Catch the words you love, here or in Chrome' },
  { icon: Sparkles, text: 'Dunkey paints them into flashcards' },
];

/** Where the learner is in the three steps. The current dot is longer, so the step is not told by colour alone. */
const StepDots = ({ step }: { step: Step }) => {
  const { colors } = useTheme();
  const index = STEPS.indexOf(step);
  return (
    <View style={styles.dots} accessible accessibilityLabel={`Step ${index + 1} of ${STEPS.length}`}>
      {STEPS.map((item, position) => (
        <View
          key={item}
          style={[styles.dot, { width: position === index ? ACTIVE_DOT : DOT, backgroundColor: position <= index ? colors.ink : colors.surface200 }]}
        />
      ))}
    </View>
  );
};

/**
 * First launch, in three steps: welcome (sign in with Google, or not now),
 * favourite genres (the rows on Home), then the AIs that paint pictures.
 * Opened from Profile, it only edits the genres. Several chips can be yellow
 * on the genres step: it is the one multi-select screen of the app.
 */
export const OnboardingScreen = () => {
  const router = useRouter();
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const isEditing = edit === '1';
  const user = useAuthStore((state) => state.user);
  const learnerName = useLearnerName();
  const openSignInSheet = useAuthStore((state) => state.openSignInSheet);
  const savedGenres = useSettingsStore((state) => state.favoriteGenres);
  const connectedAiCount = useSettingsStore((state) => state.connectedAiIds.length);
  const completeOnboarding = useSettingsStore((state) => state.completeOnboarding);
  const [step, setStep] = useState<Step>(isEditing ? 'genres' : 'welcome');
  const [pickedGenres, setPickedGenres] = useState<string[]>(savedGenres);
  const [connectingAiId, setConnectingAiId] = useState<string | null>(null);
  const hasPickedGenres = pickedGenres.length > 0;

  const handleToggleGenre = (key: string): void =>
    setPickedGenres((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]));

  /** Keeps the order of the genre list, not the order of taps. */
  const orderedGenres = (keys: string[]): string[] => GENRES.map((genre) => genre.key).filter((key) => keys.includes(key));

  /** Opens the account sheet. Once signed in, the onboarding moves on to the genres. */
  const handleOpenAccount = (): void => openSignInSheet('Create an account or log in to keep your flashcards.', () => setStep('genres'));

  const handleSaveGenres = (): void => {
    completeOnboarding(orderedGenres(pickedGenres));
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const handleFinish = (): void => {
    completeOnboarding(orderedGenres(pickedGenres));
    // Covers of the suggested books start painting now, one at a time, in the background.
    void warmUpSuggestionCovers();
    router.replace('/');
  };

  if (step === 'welcome') {
    return (
      <Screen>
        <StepDots step={step} />
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.welcome}>
          <Box align="center" gap={4}>
            <Dunkey mood="cheer" size={WELCOME_DUNKEY} />
            <SpeechBubble text={`${cheer('Yalla', learnerName)} Lie back and learn.`} dunkeyAt="below" />
          </Box>
          <Box gap={2}>
            <Text variant="display" align="center" accessibilityRole="header">
              Learning for lazy people
            </Text>
            <Text color="inkMuted" align="center">
              Listen, tap the words you like, and let Dunkey do the rest.
            </Text>
          </Box>
          <Box gap={3}>
            {PROMISES.map((promise) => (
              <Box key={promise.text} row align="center" gap={3}>
                <Box center bg="surface100" radius="pill" style={{ width: space[7] - space[2], height: space[7] - space[2] }}>
                  <Icon as={promise.icon} />
                </Box>
                <Text flex>{promise.text}</Text>
              </Box>
            ))}
          </Box>
        </ScrollView>
        <Box gap={2} px={4} pt={3} pb={4}>
          {user ? (
            <>
              <Text variant="label" color="inkMuted" align="center">
                {`Signed in as ${user.name ?? user.email ?? 'you'}`}
              </Text>
              <Button variant="primary" label="Continue" full onPress={() => setStep('genres')} />
            </>
          ) : (
            <>
              <Button variant="primary" label="Create an account or log in" full onPress={handleOpenAccount} />
              <Button variant="ghost" label="Not now" full onPress={() => setStep('genres')} />
              <Text variant="caption" color="inkSubtle" align="center">
                An account keeps your flashcards on every phone and in Chrome. You need it to listen and to make cards.
              </Text>
            </>
          )}
        </Box>
      </Screen>
    );
  }

  if (step === 'pictures') {
    return (
      <Screen>
        <StepDots step={step} />
        <View style={styles.picturesHeader}>
          <Text variant="title" accessibilityRole="header">
            Who paints your pictures?
          </Text>
          <Box row align="center" gap={3}>
            <Dunkey mood="happy" size={72} />
            <Box flex>
              <SpeechBubble text={`I paint your covers. ${cheer('Mzyan', learnerName)}`} />
            </Box>
          </Box>
          <Text color="inkMuted">
            Free AIs work now, but they are slow and give a few pictures a day. Connect your own AI for fast pictures: it is paid per image on your account.
          </Text>
        </View>
        <View style={styles.picturesList}>
          <ConnectAiList onSelect={setConnectingAiId} />
        </View>
        <Box gap={2} px={4} pt={3} pb={4}>
          <Button variant="primary" label={connectedAiCount > 0 ? 'Continue' : 'Use free AIs'} full onPress={handleFinish} />
          <Button variant="ghost" label="Back" full onPress={() => setStep('genres')} />
        </Box>
        <Sheet isOpen={connectingAiId !== null} onClose={() => setConnectingAiId(null)}>
          {!!connectingAiId && <ConnectAiForm key={connectingAiId} aiId={connectingAiId} onDone={() => setConnectingAiId(null)} />}
        </Sheet>
      </Screen>
    );
  }

  return (
    <Screen header={isEditing ? <ScreenHeader leading="back" /> : undefined}>
      {!isEditing && <StepDots step={step} />}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Text variant="display" accessibilityRole="header">
          Choose your favourite genres
        </Text>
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
      <Box gap={2} px={4} pt={3} pb={4}>
        {isEditing ? (
          <Button variant="primary" label="Save" full onPress={handleSaveGenres} />
        ) : (
          <>
            <Button variant="primary" label={hasPickedGenres ? 'Next' : 'Pick at least one'} full disabled={!hasPickedGenres} onPress={() => setStep('pictures')} />
            <Button variant="ghost" label="Skip" full onPress={() => setStep('pictures')} />
          </>
        )}
      </Box>
    </Screen>
  );
};
