import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';

import { RatingRow } from '@/components/flashcards/RatingRow';
import { ReviewCard } from '@/components/flashcards/ReviewCard';
import { Dunkey } from '@/components/mascot/Dunkey';
import { SpeechBubble } from '@/components/mascot/SpeechBubble';
import { XpChip } from '@/components/rewards/XpChip';
import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Text } from '@/components/ui/Text';
import { useAudience } from '@/hooks/useAudience';
import { useGoBack } from '@/hooks/useGoBack';
import { useFlashcardStore } from '@/store/flashcardStore';
import { useSpeechStore } from '@/store/speechStore';
import { space } from '@/theme/tokens';
import type { Flashcard } from '@/types/flashcard';
import { allCardIdsOldestFirst, dueCardIds, type Rating } from '@/utils/srs';

const styles = StyleSheet.create({
  actions: { justifyContent: 'center' },
  stats: { alignSelf: 'stretch' },
});

/** How long the "+10 XP" chip stays before the next card comes: celebrations stay short. */
const XP_CHIP_MS = 900;
/** Dunkey next to the card in Kids mode, small enough to leave the card its room. */
const COACH_SIZE = 56;

/**
 * Review the flashcards that are due, one at a time: tap to flip, then rate
 * Again, Hard, Good or Easy. Each rating schedules the card and earns XP. A
 * card rated Again comes back at the end of the session. Opens as a
 * full-screen page that slides up.
 */
export const StudyScreen = () => {
  const goBack = useGoBack();
  const { isKids, touch } = useAudience();
  const cards = useFlashcardStore((state) => state.cards);

  // Closing the review stops a sentence being read.
  useEffect(() => () => useSpeechStore.getState().stop(), []);

  // The due cards are picked when the session starts, so ratings do not reshuffle it.
  const [sessionQueue, setSessionQueue] = useState<string[]>(() => dueCardIds(cards, Date.now()));
  const [sessionIndex, setSessionIndex] = useState(0);
  const [sessionXp, setSessionXp] = useState(0);
  const [isCardFlipped, setIsCardFlipped] = useState(false);
  const [xpBurst, setXpBurst] = useState<{ id: number; amount: number } | null>(null);

  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (advanceTimer.current) clearTimeout(advanceTimer.current);
    },
    [],
  );

  const cardsById = useMemo(() => new Map(cards.map((card) => [card.id, card])), [cards]);
  const deck = sessionQueue.map((id) => cardsById.get(id)).filter((card): card is Flashcard => card !== undefined);
  const current = deck[sessionIndex];

  const handleFlip = (): void => setIsCardFlipped((isFlipped) => !isFlipped);

  const handleRate = (rating: Rating): void => {
    // The timer doubles as a lock: a second tap before the next card comes is ignored.
    if (!current || advanceTimer.current) return;
    useSpeechStore.getState().stop();
    const earnedXp = useFlashcardStore.getState().review(current.id, rating);
    setSessionXp((xp) => xp + earnedXp);
    if (rating === 'again') setSessionQueue((queue) => [...queue, current.id]);
    setXpBurst({ id: sessionIndex, amount: earnedXp });
    advanceTimer.current = setTimeout(() => {
      advanceTimer.current = null;
      setXpBurst(null);
      setIsCardFlipped(false);
      setSessionIndex((index) => index + 1);
    }, XP_CHIP_MS);
  };

  const handleReviewAll = (): void => {
    setSessionQueue(allCardIdsOldestFirst(cards));
    setSessionIndex(0);
    setSessionXp(0);
    setIsCardFlipped(false);
  };

  const header = <ScreenHeader leading="collapse" title={current ? `${sessionIndex + 1} / ${deck.length}` : 'Review'} />;

  if (cards.length === 0) {
    return (
      <Screen header={header}>
        <Box flex center gap={3} px={5}>
          {isKids && (
            <Box>
              <SpeechBubble text="Catch a word first." dunkeyAt="below" />
            </Box>
          )}
          <Dunkey mood="chill" />
          <Text variant="headline" align="center">
            No flashcards yet
          </Text>
          <Text color="inkMuted" align="center">
            While you listen, select a word and tap Add to flashcards.
          </Text>
        </Box>
      </Screen>
    );
  }

  if (deck.length === 0) {
    return (
      <Screen header={header}>
        <Box flex center gap={3} px={5}>
          {isKids && (
            <Box>
              <SpeechBubble text="Nothing to do. Mzyan!" dunkeyAt="below" />
            </Box>
          )}
          <Dunkey mood="chill" />
          <Text variant="headline" align="center">
            Nothing due right now
          </Text>
          <Text color="inkMuted" align="center">
            Your cards come back when it is time. You can still go through all of them.
          </Text>
          <Button variant="neutral" label="Review all cards" onPress={handleReviewAll} />
        </Box>
      </Screen>
    );
  }

  if (!current) {
    // A card rated Again sits twice in the queue.
    const reviewedCount = new Set(sessionQueue).size;
    return (
      <Screen header={header}>
        <Box flex center gap={5} px={5}>
          <Dunkey mood="cheer" />
          <Text variant="display" align="center">
            Mzyan!
          </Text>
          <Box row gap={3} style={styles.stats}>
            <Box flex center p={4} bg="surface100" radius="lg">
              <Text variant="title">{reviewedCount}</Text>
              <Text variant="caption" color="inkMuted">
                {reviewedCount === 1 ? 'card reviewed' : 'cards reviewed'}
              </Text>
            </Box>
            <Box flex center p={4} bg="surface100" radius="lg">
              <Text variant="title" color="sunText">
                +{sessionXp}
              </Text>
              <Text variant="caption" color="inkMuted">
                XP earned
              </Text>
            </Box>
          </Box>
          <Button variant="primary" full label="Done" onPress={goBack} />
        </Box>
      </Screen>
    );
  }

  return (
    <Screen header={header}>
      <Box flex gap={4} px={4} pb={4}>
        <ProgressBar value={sessionIndex / deck.length} accessibilityLabel={`Card ${sessionIndex + 1} of ${deck.length}`} />
        <ReviewCard
          // A new key gives each card a fresh front, also when the same card comes back after Again.
          key={`${current.id}-${sessionIndex}`}
          card={current}
          isFlipped={isCardFlipped}
          onFlip={handleFlip}
        />
        {isKids && (
          <Box row align="center" gap={2}>
            <Dunkey mood="happy" size={COACH_SIZE} />
            <SpeechBubble text={isCardFlipped ? 'How did it go?' : 'Guess first. Yalla!'} />
          </Box>
        )}
        {/* The answer is shown before the ratings: rating a card you did not check teaches nothing. */}
        <Box style={[styles.actions, { minHeight: touch + space[2] }]}>
          {!!xpBurst && <XpChip key={xpBurst.id} amount={xpBurst.amount} />}
          {!xpBurst && isCardFlipped && <RatingRow intervalDays={current.intervalDays ?? 0} onRate={handleRate} />}
          {!xpBurst && !isCardFlipped && <Button variant="neutral" full label="Show answer" onPress={handleFlip} />}
        </Box>
      </Box>
    </Screen>
  );
};
