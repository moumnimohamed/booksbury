import { cardsInCollection } from '@booksbury/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Check from 'lucide-react-native/icons/check';
import X from 'lucide-react-native/icons/x';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { NextCard, SwipeCard } from '@/components/flashcards/SwipeCard';
import { Dunkey } from '@/components/mascot/Dunkey';
import { SpeechBubble } from '@/components/mascot/SpeechBubble';
import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Text } from '@/components/ui/Text';
import { useAudience } from '@/hooks/useAudience';
import { useDonkeyReaction } from '@/hooks/useDonkeyReaction';
import { useGoBack } from '@/hooks/useGoBack';
import { useLearnerName } from '@/hooks/useLearnerName';
import { useRewards } from '@/hooks/useRewards';
import { haptics } from '@/services/haptics/haptics';
import { requireAccount, useAuthStore } from '@/store/authStore';
import { useFlashcardStore } from '@/store/flashcardStore';
import { newSessionId, useLearningStore } from '@/store/learningStore';
import { useSpeechStore } from '@/store/speechStore';
import type { Flashcard } from '@/types/flashcard';
import { isStreakMilestoneReached } from '@/utils/donkeyMood';
import { buildDeck, KNOWN_AFTER, type DeckMode, type SwipeResult } from '@/utils/learning';
import { XP } from '@/utils/rewards';

import { ReminderSheet } from './ReminderSheet';

const styles = StyleSheet.create({
  deck: { flex: 1 },
  stats: { alignSelf: 'stretch' },
});

/** Dunkey under the deck, small enough to leave the card its room. */
const COACH_SIZE = 56;
/** Dunkey's whole drawing, confetti included, on the session-complete view. */
const CELEBRATE_SIZE = 280;
const BUTTON_SIZE = 64;

type SessionResults = { remembered: number; notYet: number; gainedIds: string[] };

type StatBoxProps = { value: string; label: string; isReward?: boolean };

const StatBox = ({ value, label, isReward = false }: StatBoxProps) => (
  <Box flex center p={4} bg="surface100" radius="lg">
    <Text variant="title" color={isReward ? 'sunText' : 'ink'}>
      {value}
    </Text>
    <Text variant="caption" color="inkMuted" align="center">
      {label}
    </Text>
  </Box>
);

/**
 * The swipe review: one card at a time, right for "I remember", left for
 * "not yet", or the two buttons. Each card shows once per session. Three
 * sessions in a row remembered make a word known: it leaves the deck and joins
 * the words gained. `?deck=weekly` opens only the words to review (the weekly
 * reminder's link). Opens as a full-screen page that slides up.
 */
export const StudyScreen = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const goBack = useGoBack();
  const { isKids } = useAudience();
  const { deck: deckParam, collectionId } = useLocalSearchParams<{ deck?: string; collectionId?: string }>();
  const deckMode: DeckMode = deckParam === 'weekly' ? 'weekly' : 'all';
  const isSignedIn = useAuthStore((state) => !!state.user);
  const learnerName = useLearnerName();
  const library = useFlashcardStore((state) => state.cards);
  const cards = useMemo(() => collectionId ? cardsInCollection(library, collectionId) : library, [library, collectionId]);
  const progress = useLearningStore((state) => state.progress);
  const isReminderPromptShown = useLearningStore((state) => state.reminder.isPromptShown);
  const swipe = useLearningStore((state) => state.swipe);
  const swipeCardRef = useRef<ComponentRef<typeof SwipeCard>>(null);
  const { streak } = useRewards();
  const { donkeyReaction, reactTo } = useDonkeyReaction();

  // Closing the review stops a sentence being read.
  useEffect(() => () => useSpeechStore.getState().stop(), []);

  // Picked once when the session starts, so swipes do not reshuffle it.
  const [sessionId] = useState(newSessionId);
  const [sessionDeck] = useState<string[]>(() => buildDeck(cards, progress, deckMode));
  const [sessionIndex, setSessionIndex] = useState(0);
  const [isCardFlipped, setIsCardFlipped] = useState(false);
  const [sessionResults, setSessionResults] = useState<SessionResults>({ remembered: 0, notYet: 0, gainedIds: [] });
  const [isReminderDismissed, setIsReminderDismissed] = useState(false);
  // The first swipe of the day can grow the streak: compared at the end to spot a milestone.
  const [streakDaysAtStart] = useState(streak.days);

  const cardsById = useMemo(() => new Map(cards.map((card) => [card.id, card])), [cards]);
  const deck = sessionDeck.map((id) => cardsById.get(id)).filter((card): card is Flashcard => card !== undefined);
  const current = deck[sessionIndex];
  const next = deck[sessionIndex + 1];
  const isSessionDone = deck.length > 0 && !current;

  // The first finished session offers the weekly reminder, once.
  const isReminderSheetOpen = isSessionDone && !isReminderPromptShown && !isReminderDismissed;

  const handleSwiped = (result: SwipeResult): void => {
    if (!current) return;
    useSpeechStore.getState().stop();
    const change = swipe(current.id, result, sessionId);
    if (change?.event.becameKnown) haptics.success();
    reactTo(result);
    setSessionResults((results) => ({
      remembered: results.remembered + (result === 'right' ? 1 : 0),
      notYet: results.notYet + (result === 'left' ? 1 : 0),
      gainedIds: change?.event.becameKnown ? [...results.gainedIds, current.id] : results.gainedIds,
    }));
    setIsCardFlipped(false);
    setSessionIndex((index) => index + 1);
  };

  const handleButton = (result: SwipeResult): void => swipeCardRef.current?.swipe(result);

  const handleStudyAll = (): void => router.replace('/study');

  const handleCloseReminderSheet = (): void => {
    setIsReminderDismissed(true);
    useLearningStore.getState().setReminder({ isPromptShown: true });
  };

  const headerTitle = (): string => {
    if (current) return `${sessionIndex + 1} / ${deck.length}`;
    return deckMode === 'weekly' ? t('study.weeklyTitle') : t('study.title');
  };
  const header = <ScreenHeader leading="collapse" title={headerTitle()} />;

  if (!isSignedIn) {
    return (
      <Screen header={header}>
        <Box flex center gap={3} px={5}>
          <Dunkey mood="neutral" />
          <Text variant="headline" align="center">
            {t('study.loginTitle')}
          </Text>
          <Text color="inkMuted" align="center">
            {t('study.loginBody')}
          </Text>
          <Button variant="primary" label={t('study.loginButton')} onPress={() => requireAccount(t('study.loginReason'), () => undefined)} />
        </Box>
      </Screen>
    );
  }

  if (cards.length === 0) {
    return (
      <Screen header={header}>
        <Box flex center gap={3} px={5}>
          <Dunkey mood="neutral" />
          <Text variant="headline" align="center">
            {t('study.noCardsTitle')}
          </Text>
          <Text color="inkMuted" align="center">
            {t('study.noCardsBody')}
          </Text>
        </Box>
      </Screen>
    );
  }

  if (deck.length === 0) {
    const isWeekly = deckMode === 'weekly';
    const nothingWeeklyBody = learnerName ? t('study.nothingWeeklyBodyNamed', { name: learnerName }) : t('study.nothingWeeklyBody');
    return (
      <Screen header={header}>
        <Box flex center gap={3} px={5}>
          <Dunkey mood="celebrate" />
          <Text variant="headline" align="center">
            {isWeekly ? t('study.nothingWeeklyTitle') : t('study.allKnownTitle')}
          </Text>
          <Text color="inkMuted" align="center">
            {isWeekly ? nothingWeeklyBody : t('study.allKnownBody')}
          </Text>
          {isWeekly ? (
            <Button variant="neutral" label={t('study.studyAllCards')} onPress={handleStudyAll} />
          ) : (
            <Button variant="neutral" label={t('study.wordsGainedTitle')} onPress={() => router.replace('/words-gained')} />
          )}
        </Box>
      </Screen>
    );
  }

  if (!current) {
    const swiped = sessionResults.remembered + sessionResults.notYet;
    const isMilestone = isStreakMilestoneReached(streakDaysAtStart, streak.days);
    const gained = sessionResults.gainedIds.map((id) => cardsById.get(id)?.text).filter((text): text is string => !!text);
    return (
      <Screen header={header}>
        <Box flex center gap={5} px={5}>
          <Dunkey mood="celebrate" size={CELEBRATE_SIZE} framing="cell" />
          <Box gap={1} align="center">
            <Text variant="display" align="center">
              {learnerName ? t('study.cheerNamed', { name: learnerName }) : t('study.cheer')}
            </Text>
            {isMilestone && (
              <Text variant="headline" color="sunText" align="center">
                {t('study.streakMilestone', { count: streak.days })}
              </Text>
            )}
          </Box>
          <Box row gap={3} style={styles.stats}>
            <StatBox value={String(sessionResults.remembered)} label={t('study.statRemembered', { count: sessionResults.remembered })} />
            <StatBox value={String(sessionResults.notYet)} label={t('study.statNotYet')} />
            <StatBox value={`+${swiped * XP.review}`} label={t('study.statXpEarned')} isReward />
          </Box>
          {gained.length > 0 && (
            <Box gap={1} align="center">
              <Text variant="label" color="inkMuted">
                {t('study.wordsGainedCount', { count: gained.length })}
              </Text>
              <Text variant="headline" align="center" numberOfLines={3}>
                {gained.join(' · ')}
              </Text>
            </Box>
          )}
          <Box gap={2} style={styles.stats}>
            <Button variant="primary" full label={t('common.done')} onPress={goBack} />
            <Button variant="ghost" full label={t('study.seeProgress')} onPress={() => router.replace('/stats')} />
          </Box>
        </Box>
        <ReminderSheet isOpen={isReminderSheetOpen} onClose={handleCloseReminderSheet} isFirstTime />
      </Screen>
    );
  }

  const cardMood = donkeyReaction ?? (isCardFlipped ? 'neutral' : 'thinking');

  return (
    <Screen header={header}>
      <Box flex gap={4} px={4} pb={4}>
        <ProgressBar value={sessionIndex / deck.length} accessibilityLabel={t('study.cardPosition', { current: sessionIndex + 1, total: deck.length })} />
        <View style={styles.deck}>
          {!!next && <NextCard key={next.id} card={next} />}
          <SwipeCard
            // A new key per card: each one starts centred, front side up.
            key={current.id}
            ref={swipeCardRef}
            card={current}
            isFlipped={isCardFlipped}
            onFlip={() => setIsCardFlipped((isFlipped) => !isFlipped)}
            onSwiped={handleSwiped}
          />
        </View>
        <Box row align="center" justify={isKids ? 'start' : 'center'} gap={2}>
          <Dunkey mood={cardMood} size={COACH_SIZE} />
          {isKids && <SpeechBubble text={learnerName ? t('study.kidsHintNamed', { name: learnerName }) : t('study.kidsHint')} />}
        </Box>
        <Box row align="center" justify="center" gap={6}>
          <Box align="center" gap={1}>
            <IconButton icon={X} variant="neutral" size={BUTTON_SIZE} onPress={() => handleButton('left')} accessibilityLabel={t('study.notYet')} />
            <Text variant="caption" color="inkMuted">
              {t('study.notYet')}
            </Text>
          </Box>
          <Box align="center" gap={1}>
            <IconButton icon={Check} variant="ink" size={BUTTON_SIZE} onPress={() => handleButton('right')} accessibilityLabel={t('study.iRemember')} />
            <Text variant="caption" color="inkMuted">
              {t('study.remember')}
            </Text>
          </Box>
        </Box>
        <Text variant="caption" color="inkSubtle" align="center">
          {t('study.knownRule', { count: KNOWN_AFTER })}
        </Text>
      </Box>
    </Screen>
  );
};
