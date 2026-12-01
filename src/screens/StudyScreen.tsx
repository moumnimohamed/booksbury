import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Cover } from '@/components/audiobook/Cover';
import { SwipeCard, type SwipeCardHandle } from '@/components/flashcards/SwipeCard';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Icon, type IconName } from '@/components/ui/Icon';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { RoundIconButton } from '@/components/ui/RoundIconButton';
import { Screen } from '@/components/ui/Screen';
import { coverService } from '@/services/cover/coverService';
import { useFlashcardStore } from '@/store/flashcardStore';
import { languageName } from '@/services/translation/translationService';
import { useSettingsStore } from '@/store/settingsStore';
import { useSpeechStore } from '@/store/speechStore';
import { useTranscriptStore } from '@/store/transcriptStore';
import { useTheme, type ColorToken } from '@/theme';
import type { Flashcard } from '@/types/flashcard';
import { studyOrder } from '@/utils/study';
import { formatClock } from '@/utils/time';

import { useGoBack } from './book/useGoBack';

type Swipe = { id: string; known: boolean; previous: Pick<Flashcard, 'status' | 'reviewedAt'> };

/** Front: the passage, with its painting when there is one. */
function CardFront({ card }: { card: Flashcard }) {
  const { radius, spacing, typography } = useTheme();
  return (
    <View style={{ flex: 1, gap: spacing.lg }}>
      {card.image ? (
        <Cover uri={coverService.imageUri(card.image)} aspectRatio={16 / 10} borderRadius={radius.md} />
      ) : null}
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <AppText
          align="center"
          numberOfLines={card.image ? 7 : 12}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          style={{ fontFamily: typography.families.readingSerif, fontSize: 22, lineHeight: 32 }}>
          “{card.text}”
        </AppText>
      </View>
      <AppText variant="caption" color="textSecondary" align="center">
        Tap to flip
      </AppText>
    </View>
  );
}

/** Back: where the passage comes from, and a way to hear it. */
function CardBack({ card }: { card: Flashcard }) {
  const { spacing } = useTheme();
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
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md }}>
      <AppText variant="caption" color="textSecondary">
        {languageName(translateTo)}
      </AppText>
      {translation ? (
        <AppText variant="title" align="center" numberOfLines={8} adjustsFontSizeToFit minimumFontScale={0.6}>
          {translation}
        </AppText>
      ) : translating ? (
        <ActivityIndicator />
      ) : null}
      {card.bookTitle ? (
        <AppText variant="caption" color="textSecondary" align="center" numberOfLines={1}>
          {card.bookTitle} · {formatClock(card.startSec)}
        </AppText>
      ) : null}
      <Button
        label={speaking ? 'Stop' : 'Listen'}
        icon={speaking ? 'pause' : 'play'}
        variant="secondary"
        size="compact"
        onPress={() => (speaking ? stop() : translation ? speak(card.id, translation, translateTo) : speak(card.id, card.text, language))}
      />
    </View>
  );
}

function RoundAction({
  icon,
  label,
  color,
  onPress,
  disabled = false,
}: {
  icon: IconName;
  label: string;
  color: ColorToken;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors, radius } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        width: 64,
        height: 64,
        borderRadius: radius.pill,
        backgroundColor: colors.elevated,
        borderWidth: 2,
        borderColor: colors[color],
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.35 : pressed ? 0.7 : 1,
      })}>
      <Icon name={icon} color={color} />
    </Pressable>
  );
}

/**
 * Study the flashcards, Quizlet style: one card at a time, tap to flip,
 * swipe right when you know it and left when you are still learning it.
 * Cards still being learned come first. Opens as a full-screen modal.
 */
export function StudyScreen() {
  const goBack = useGoBack();
  const { colors, radius, spacing } = useTheme();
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
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.screen }}>
      <RoundIconButton icon="close" label="Close" tone="plain" onPress={goBack} />
      <View style={{ flex: 1, gap: spacing.xs }}>
        <AppText variant="label" align="center">
          {deck.length > 0 ? `${Math.min(index + 1, deck.length)} / ${deck.length}` : 'Study'}
        </AppText>
        <ProgressBar value={deck.length > 0 ? index / deck.length : 0} />
      </View>
      <View style={{ width: 48 }} />
    </View>
  );

  if (cards.length === 0) {
    return (
      <Screen bottomInset>
        {header}
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <EmptyState icon="text" title="No flashcards yet" message="In the reader, long-press a line to save it." />
        </View>
      </Screen>
    );
  }

  // Session over: what was known, and another round for the rest.
  if (!current) {
    const learning = swipes.filter((swipe) => !swipe.known).map((swipe) => swipe.id);
    const known = swipes.length - learning.length;
    return (
      <Screen bottomInset>
        {header}
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: spacing.xl, gap: spacing.xl }}>
          <AppText variant="display" align="center">
            {learning.length === 0 ? 'You know them all' : 'Nice work'}
          </AppText>
          <View style={{ flexDirection: 'row', gap: spacing.md, alignSelf: 'stretch' }}>
            <View style={{ flex: 1, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.surface, alignItems: 'center' }}>
              <AppText variant="display" color="success">
                {known}
              </AppText>
              <AppText variant="body">Known</AppText>
            </View>
            <View style={{ flex: 1, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.surface, alignItems: 'center' }}>
              <AppText variant="display" color="accent">
                {learning.length}
              </AppText>
              <AppText variant="body">Still learning</AppText>
            </View>
          </View>
          <View style={{ alignSelf: 'stretch', gap: spacing.sm }}>
            {learning.length > 0 ? (
              <Button label={`Study the ${learning.length} again`} onPress={() => restart(learning)} />
            ) : (
              <Button label="Study all again" onPress={() => restart(studyOrder(cards))} />
            )}
            <Button label="Done" variant="ghost" onPress={goBack} />
          </View>
        </View>
      </Screen>
    );
  }

  return (
    <Screen bottomInset>
      {header}
      <View style={{ flex: 1, padding: spacing.xl, paddingTop: spacing.xxl }}>
        {/* The next card waits underneath, slightly smaller. */}
        {next ? (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: spacing.xxl + spacing.md,
              right: spacing.xl,
              bottom: spacing.xl - spacing.md,
              left: spacing.xl,
              borderRadius: radius.lg,
              backgroundColor: colors.elevated,
              opacity: 0.7,
              transform: [{ scale: 0.94 }],
            }}
          />
        ) : null}
        <SwipeCard
          // A new key gives each card a fresh position and flip.
          key={`${current.id}-${index}`}
          ref={cardRef}
          front={<CardFront card={current} />}
          back={<CardBack card={current} />}
          onSwiped={onSwiped}
        />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: spacing.xxl, paddingBottom: spacing.lg }}>
        <RoundAction icon="close" label="Still learning" color="accent" onPress={() => cardRef.current?.swipe(false)} />
        <RoundAction icon="rotate-left" label="Undo" color="textSecondary" disabled={swipes.length === 0} onPress={undo} />
        <RoundAction icon="tick" label="Know it" color="success" onPress={() => cardRef.current?.swipe(true)} />
      </View>
      <AppText variant="caption" color="textSecondary" align="center" style={{ paddingBottom: spacing.sm }}>
        Swipe right if you know it, left to keep learning
      </AppText>
    </Screen>
  );
}
