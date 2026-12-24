import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Square from 'lucide-react-native/icons/square';
import Volume2 from 'lucide-react-native/icons/volume-2';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Cover } from '@/components/audiobook/Cover';
import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { Spinner } from '@/components/ui/Spinner';
import { Tag } from '@/components/ui/Tag';
import { Tap } from '@/components/ui/Tap';
import { Text } from '@/components/ui/Text';
import { useAudience } from '@/hooks/useAudience';
import { usePlayBook } from '@/hooks/usePlayBook';
import { coverService } from '@/services/cover/coverService';
import { haptics } from '@/services/haptics/haptics';
import { languageName } from '@/services/translation/translationService';
import { useFlashcardStore } from '@/store/flashcardStore';
import { useLibraryStore } from '@/store/libraryStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useSpeechStore } from '@/store/speechStore';
import { useTranscriptStore } from '@/store/transcriptStore';
import { space, type TextVariant } from '@/theme/tokens';
import type { Flashcard } from '@/types/flashcard';
import { formatClock } from '@/utils/time';

const SOURCE_HEIGHT = 32;

const styles = StyleSheet.create({
  card: { overflow: 'hidden' },
  source: { height: SOURCE_HEIGHT, maxWidth: '100%' },
  sourceText: { flexShrink: 1 },
  face: { flex: 1, gap: space[4] },
  photo: { flex: 7, minHeight: 0 },
  termWithPhoto: { flex: 3, minHeight: 0 },
  aiTag: { position: 'absolute', left: space[2], bottom: space[2] },
});

const FLIP_MS = 180;

/** A word or short phrase gets the big `cardTerm` style. Sentences step down so they fit. */
const SHORT_TEXT_MAX = 40;
const MEDIUM_TEXT_MAX = 140;
/** Lines of text on the front before it shrinks, with and without a picture above it. */
const FRONT_LINES = 12;
const FRONT_LINES_WITH_PHOTO = 7;

type ReviewCardProps = {
  card: Flashcard;
  isFlipped: boolean;
  onFlip: () => void;
};

/**
 * The flashcard of a review. Front: where it comes from, its picture and the
 * text. Tapping the card flips it to the translation, with a listen button.
 * Tapping the source line opens the book at that moment.
 */
export const ReviewCard = ({ card, isFlipped, onFlip }: ReviewCardProps) => {
  const { t } = useTranslation();
  const handleFlip = (): void => {
    haptics.tap();
    onFlip();
  };
  const { touch } = useAudience();
  const playBook = usePlayBook();
  const book = useLibraryStore((state) => state.books[card.bookId]);
  const isSpeaking = useSpeechStore((state) => state.speakingId === card.id);
  const speak = useSpeechStore((state) => state.speak);
  const stopSpeech = useSpeechStore((state) => state.stop);
  const bookLanguage = useTranscriptStore((state) => state.transcripts[card.bookId]?.languageCode);
  const translateTo = useSettingsStore((state) => state.translateTo);
  const translate = useFlashcardStore((state) => state.translate);
  const isTranslating = useFlashcardStore((state) => !!state.translatingCards[card.id]);
  const translateError = useFlashcardStore((state) => state.translateErrors[card.id]);
  const translation = card.translations?.[translateTo];

  // Fetched as soon as the card is shown, so it is ready when the card is flipped.
  // Flipping asks again, which retries after a failed attempt.
  useEffect(() => {
    if (!translation) void translate(card.id, translateTo);
  }, [card.id, translateTo, translation, translate, isFlipped]);

  const variantFor = (text: string): TextVariant => {
    if (text.length <= SHORT_TEXT_MAX) return 'cardTerm';
    if (text.length <= MEDIUM_TEXT_MAX) return 'headline';
    return 'body';
  };

  const handleListen = (): void => {
    if (isSpeaking) stopSpeech();
    else if (translation) speak(card.id, translation, translateTo);
    else speak(card.id, card.text, bookLanguage);
  };

  const handleOpenSource = (): void => {
    if (!book) return;
    stopSpeech();
    playBook(book, card.startSec);
  };

  const sourceLine = `${card.bookTitle} · ${formatClock(card.startSec)}`;
  const frontLineCount = card.image ? FRONT_LINES_WITH_PHOTO : FRONT_LINES;

  return (
    <Card radius="lg" p={0} flex style={styles.card}>
      {!!card.bookTitle && (
        <Box px={5} pt={5} align="start">
          {book ? (
            <Tap
              row
              align="center"
              gap={1}
              px={3}
              bg="sun100"
              radius="pill"
              style={styles.source}
              hitSlop={Math.max(0, (touch - SOURCE_HEIGHT) / 2)}
              onPress={handleOpenSource}
              accessibilityRole="link"
              accessibilityLabel={t('study.openSource', { title: card.bookTitle, time: formatClock(card.startSec) })}>
              <Text variant="caption" color="sunText" numberOfLines={1} style={styles.sourceText}>
                {sourceLine}
              </Text>
              <Icon as={ChevronRight} size={14} color="sunText" />
            </Tap>
          ) : (
            <Box row align="center" px={3} bg="sun100" radius="pill" style={styles.source}>
              <Text variant="caption" color="sunText" numberOfLines={1} style={styles.sourceText}>
                {sourceLine}
              </Text>
            </Box>
          )}
        </Box>
      )}

      <Tap
        flex
        p={5}
        pressedBg="surface100"
        onPress={handleFlip}
        accessibilityLabel={isFlipped ? (translation ?? t('study.translationTo', { language: languageName(translateTo) })) : card.text}
        accessibilityHint={isFlipped ? t('study.showsCardText') : t('study.showsTranslation')}>
        {/* A new key per side replays the fade: that is the flip. */}
        <Animated.View key={isFlipped ? 'back' : 'front'} entering={FadeIn.duration(FLIP_MS)} style={styles.face}>
          {isFlipped ? (
            <Box flex center gap={3}>
              <Text variant="caption" color="inkSubtle">
                {languageName(translateTo)}
              </Text>
              {!!translation && (
                <Text variant={variantFor(translation)} align="center" numberOfLines={10} adjustsFontSizeToFit minimumFontScale={0.6}>
                  {translation}
                </Text>
              )}
              {!translation && isTranslating && <Spinner />}
              {!translation && !isTranslating && !!translateError && (
                <Text variant="label" color="danger" align="center">
                  {translateError}
                </Text>
              )}
            </Box>
          ) : (
            <>
              {!!card.image && (
                <View style={styles.photo}>
                  <Cover uri={coverService.imageUri(card.image)} height="100%" fill="blur" />
                  {/* Photos picked from the phone are saved with seed 0. Generated pictures always have one. */}
                  {card.image.seed > 0 && (
                    <View style={styles.aiTag}>
                      <Tag label={t('flashcards.aiTag')} tone="glass" />
                    </View>
                  )}
                </View>
              )}
              <Box flex center style={card.image ? styles.termWithPhoto : undefined}>
                <Text variant={variantFor(card.text)} align="center" numberOfLines={frontLineCount} adjustsFontSizeToFit minimumFontScale={0.6}>
                  {card.text}
                </Text>
              </Box>
              <Text variant="caption" color="inkSubtle" align="center">
                {t('study.tapToFlip')}
              </Text>
            </>
          )}
        </Animated.View>
      </Tap>

      {isFlipped && (
        <Box px={5} pb={5} align="center">
          <Button size="sm" icon={isSpeaking ? Square : Volume2} label={isSpeaking ? t('study.stopListening') : t('study.listen')} onPress={handleListen} />
        </Box>
      )}
    </Card>
  );
};
