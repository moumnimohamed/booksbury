import { Check, Pause, Play, RotateCcw, Type, X } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';

import { Cover } from '@/components/audiobook/Cover';
import { SwipeCard, type SwipeCardHandle } from '@/components/flashcards/SwipeCard';
import { Box } from '@/components/ui/box';
import { Button, ButtonIcon, ButtonText } from '@/components/ui/button';
import { Center } from '@/components/ui/center';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { Icon } from '@/components/ui/icon';
import { Progress, ProgressFilledTrack } from '@/components/ui/progress';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { Spinner } from '@/components/ui/spinner';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { fontFamilies } from '@/constants/readerColors';
import { coverService } from '@/services/cover/coverService';
import { languageName } from '@/services/translation/translationService';
import { useFlashcardStore } from '@/store/flashcardStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useSpeechStore } from '@/store/speechStore';
import { useTranscriptStore } from '@/store/transcriptStore';
import type { Flashcard } from '@/types/flashcard';
import { studyOrder } from '@/utils/study';
import { formatClock } from '@/utils/time';

import { useGoBack } from './book/useGoBack';

type Swipe = { id: string; known: boolean; previous: Pick<Flashcard, 'status' | 'reviewedAt'> };

/** Front: the passage, with its painting when there is one. */
function CardFront({ card }: { card: Flashcard }) {
  return (
    <VStack className="flex-1 gap-4">
      {card.image ? <Cover uri={coverService.imageUri(card.image)} aspectRatio={16 / 10} rounded="rounded-xl" /> : null}
      <Center className="flex-1">
        <Text
          className="text-center"
          numberOfLines={card.image ? 7 : 12}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          style={{ fontFamily: fontFamilies.reading, fontSize: 22, lineHeight: 32 }}>
          “{card.text}”
        </Text>
      </Center>
      <Text size="sm" className="text-center text-muted-foreground">
        Tap to flip
      </Text>
    </VStack>
  );
}

/** Back: the translation, where the passage comes from, and a way to hear it. */
function CardBack({ card }: { card: Flashcard }) {
  const speaking = useSpeechStore((state) => state.speakingId === card.id);
  const speak = useSpeechStore((state) => state.speak);
  const stop = useSpeechStore((state) => state.stop);
  const language = useTranscriptStore((state) => state.transcripts[card.bookId]?.languageCode);
  const translateTo = useSettingsStore((state) => state.translateTo);
  const translate = useFlashcardStore((state) => state.translate);
  const translating = useFlashcardStore((state) => !!state.translating[card.id]);
  const translation = card.translations?.[translateTo];

  // Fetched as soon as the card is shown, so it is ready when the card is flipped.
  useEffect(() => {
    if (!translation) void translate(card.id, translateTo);
  }, [card.id, translateTo, translation, translate]);

  return (
    <Center className="flex-1 gap-3">
      <Text size="sm" className="text-muted-foreground">
        {languageName(translateTo)}
      </Text>
      {translation ? (
        <Heading size="xl" className="text-center font-heading font-normal" numberOfLines={8} adjustsFontSizeToFit minimumFontScale={0.6}>
          {translation}
        </Heading>
      ) : translating ? (
        <Spinner />
      ) : null}
      {card.bookTitle ? (
        <Text size="sm" className="text-center text-muted-foreground" numberOfLines={1}>
          {card.bookTitle} · {formatClock(card.startSec)}
        </Text>
      ) : null}
      <Button
        variant="secondary"
        size="sm"
        className="rounded-full"
        onPress={() => (speaking ? stop() : translation ? speak(card.id, translation, translateTo) : speak(card.id, card.text, language))}>
        <ButtonIcon as={speaking ? Pause : Play} />
        <ButtonText>{speaking ? 'Stop' : 'Listen'}</ButtonText>
      </Button>
    </Center>
  );
}

/**
 * Study the flashcards, Quizlet style: one card at a time, tap to flip,
 * swipe right when you know it and left when you are still learning it.
 * Cards still being learned come first. Opens as a full-screen page.
 */
export function StudyScreen() {
  const goBack = useGoBack();
  const cards = useFlashcardStore((state) => state.cards);
  const review = useFlashcardStore((state) => state.review);
  const restoreStatus = useFlashcardStore((state) => state.restoreStatus);
  const cardRef = useRef<SwipeCardHandle>(null);

  // Closing the study session stops a sentence being read.
  useEffect(() => () => useSpeechStore.getState().stop(), []);

  // The order is fixed when the session starts, so swipes do not reshuffle it.
  const [queue, setQueue] = useState<string[]>(() => studyOrder(cards));
  const [index, setIndex] = useState(0);
  const [swipes, setSwipes] = useState<Swipe[]>([]);

  const byId = useMemo(() => new Map(cards.map((card) => [card.id, card])), [cards]);
  const deck = queue.map((id) => byId.get(id)).filter((card): card is Flashcard => card !== undefined);
  const current = deck[index];
  const next = deck[index + 1];

  const onSwiped = (known: boolean): void => {
    if (!current) return;
    setSwipes((list) => [...list, { id: current.id, known, previous: { status: current.status, reviewedAt: current.reviewedAt } }]);
    review(current.id, known);
    setIndex((value) => value + 1);
  };

  const undo = (): void => {
    const last = swipes[swipes.length - 1];
    if (!last) return;
    restoreStatus(last.id, last.previous);
    setSwipes((list) => list.slice(0, -1));
    setIndex((value) => Math.max(0, value - 1));
  };

  const restart = (ids: string[]): void => {
    setQueue(ids);
    setIndex(0);
    setSwipes([]);
  };

  const header = (
    <HStack className="items-center gap-3 px-4">
      <Button size="icon" variant="secondary" className="h-12 w-12 rounded-full" onPress={goBack} accessibilityLabel="Close">
        <ButtonIcon as={X} className="h-6 w-6" />
      </Button>
      <VStack className="flex-1 gap-1">
        <Text className="text-center font-label">{deck.length > 0 ? `${Math.min(index + 1, deck.length)} / ${deck.length}` : 'Study'}</Text>
        <Progress value={deck.length > 0 ? (index / deck.length) * 100 : 0} className="h-1 bg-border">
          <ProgressFilledTrack className="bg-brand" />
        </Progress>
      </VStack>
      <Box className="w-12" />
    </HStack>
  );

  if (cards.length === 0) {
    return (
      <SafeAreaView className="flex-1 bg-background">
        {header}
        <Center className="flex-1 gap-2">
          <Box className="mb-1 h-16 w-16 items-center justify-center rounded-full bg-muted">
            <Icon as={Type} size="xl" />
          </Box>
          <Heading size="lg" className="font-heading font-normal">
            No flashcards yet
          </Heading>
          <Text className="text-center text-muted-foreground">In the reader, long-press a line to save it.</Text>
        </Center>
      </SafeAreaView>
    );
  }

  // Session over: what was known, and another round for the rest.
  if (!current) {
    const learning = swipes.filter((swipe) => !swipe.known).map((swipe) => swipe.id);
    const known = swipes.length - learning.length;
    return (
      <SafeAreaView className="flex-1 bg-background">
        {header}
        <Center className="flex-1 gap-6 px-6">
          <Heading size="2xl" className="text-center font-heading font-normal">
            {learning.length === 0 ? 'You know them all' : 'Nice work'}
          </Heading>
          <HStack className="gap-3 self-stretch">
            <VStack className="flex-1 items-center rounded-2xl bg-secondary p-4">
              <Heading size="2xl" className="font-heading font-normal text-success">
                {known}
              </Heading>
              <Text>Known</Text>
            </VStack>
            <VStack className="flex-1 items-center rounded-2xl bg-secondary p-4">
              <Heading size="2xl" className="font-heading font-normal text-brand">
                {learning.length}
              </Heading>
              <Text>Still learning</Text>
            </VStack>
          </HStack>
          <VStack className="gap-2 self-stretch">
            <Button size="lg" className="h-12 rounded-full" onPress={() => restart(learning.length > 0 ? learning : studyOrder(cards))}>
              <ButtonText>{learning.length > 0 ? `Study the ${learning.length} again` : 'Study all again'}</ButtonText>
            </Button>
            <Button variant="ghost" className="rounded-full" onPress={goBack}>
              <ButtonText>Done</ButtonText>
            </Button>
          </VStack>
        </Center>
      </SafeAreaView>
    );
  }

  const swipeLeft = (): void => cardRef.current?.swipe(false);
  const swipeRight = (): void => cardRef.current?.swipe(true);

  return (
    <SafeAreaView className="flex-1 bg-background">
      {header}
      <Box className="flex-1 p-6 pt-8">
        {/* The next card waits underneath, slightly smaller. */}
        {next ? <Box pointerEvents="none" className="absolute bottom-3 left-6 right-6 top-11 scale-95 rounded-2xl bg-elevated opacity-70" /> : null}
        <SwipeCard
          // A new key gives each card a fresh position and flip.
          key={`${current.id}-${index}`}
          ref={cardRef}
          front={<CardFront card={current} />}
          back={<CardBack card={current} />}
          onSwiped={onSwiped}
        />
      </Box>
      <HStack className="items-center justify-center gap-8 pb-4">
        <Button size="icon" variant="outline" className="h-16 w-16 rounded-full border-2 border-brand bg-elevated" onPress={swipeLeft} accessibilityLabel="Still learning">
          <ButtonIcon as={X} className="h-6 w-6 text-brand" />
        </Button>
        <Button
          size="icon"
          variant="outline"
          className="h-16 w-16 rounded-full border-2 border-muted-foreground bg-elevated"
          isDisabled={swipes.length === 0}
          onPress={undo}
          accessibilityLabel="Undo">
          <ButtonIcon as={RotateCcw} className="h-6 w-6 text-muted-foreground" />
        </Button>
        <Button size="icon" variant="outline" className="h-16 w-16 rounded-full border-2 border-success bg-elevated" onPress={swipeRight} accessibilityLabel="Know it">
          <ButtonIcon as={Check} className="h-6 w-6 text-success" />
        </Button>
      </HStack>
      <Text size="sm" className="pb-2 text-center text-muted-foreground">
        Swipe right if you know it, left to keep learning
      </Text>
    </SafeAreaView>
  );
}
