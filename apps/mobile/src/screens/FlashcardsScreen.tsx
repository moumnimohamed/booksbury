import { cardsInCollection } from '@booksbury/shared';
import { useRouter } from 'expo-router';
import Clock from 'lucide-react-native/icons/clock';
import Ellipsis from 'lucide-react-native/icons/ellipsis';
import Globe from 'lucide-react-native/icons/globe';
import GraduationCap from 'lucide-react-native/icons/graduation-cap';
import ImagePlus from 'lucide-react-native/icons/image-plus';
import Languages from 'lucide-react-native/icons/languages';
import Pencil from 'lucide-react-native/icons/pencil';
import Sparkles from 'lucide-react-native/icons/sparkles';
import Trash2 from 'lucide-react-native/icons/trash-2';
import Volume2 from 'lucide-react-native/icons/volume-2';
import VolumeX from 'lucide-react-native/icons/volume-x';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, View } from 'react-native';

import { Cover } from '@/components/audiobook/Cover';
import { CollectionPicker } from '@/components/flashcards/CollectionPicker';
import { CsvImportButton } from '@/components/flashcards/CsvImportButton';
import { Dunkey } from '@/components/mascot/Dunkey';
import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Divider } from '@/components/ui/Divider';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { Menu } from '@/components/ui/Menu';
import { Spinner } from '@/components/ui/Spinner';
import { Tag } from '@/components/ui/Tag';
import { Tap } from '@/components/ui/Tap';
import { Text } from '@/components/ui/Text';
import { useAudience } from '@/hooks/useAudience';
import { useBottomSpace } from '@/hooks/useBottomSpace';
import { useNow } from '@/hooks/useNow';
import { coverService, paintingOrderFor } from '@/services/cover/coverService';
import { languageName } from '@/services/translation/translationService';
import { useFlashcardStore } from '@/store/flashcardStore';
import { useLearningStore } from '@/store/learningStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useSpeechStore } from '@/store/speechStore';
import { useTranscriptStore } from '@/store/transcriptStore';
import { radius, space } from '@/theme/tokens';
import type { Flashcard } from '@/types/flashcard';
import { confirmDestructive } from '@/utils/confirm';
import { buildDeck } from '@/utils/learning';

const styles = StyleSheet.create({
  list: { gap: space[3], paddingHorizontal: space[4] },
  columns: { gap: space[3] },
  // Inside the card's 1px border, so the photo follows its corners without clipping the card's shadow.
  clip: { flex: 1, overflow: 'hidden', borderRadius: radius.lg - 1 },
  photo: { aspectRatio: 1 },
  badge: { position: 'absolute', top: space[2], left: space[2] },
  more: { position: 'absolute', top: space[2], right: space[2] },
  body: { minHeight: 96 },
  besideMore: { paddingRight: space[6] },
  notice: { marginHorizontal: space[3], marginBottom: space[2] },
});

const MINUTE_MS = 60_000;
const ROUND_BUTTON_SIZE = 36;

type FlashcardTileProps = {
  card: Flashcard;
  /** Epoch milliseconds, to count the minutes left before a queued image is tried again. */
  now: number;
};

/**
 * One flashcard in the grid: its photo and the passage. Tap it, or its
 * translate button, to see the translation in the language chosen in Profile
 * under the passage, and again to hide it. The speaker button reads it aloud.
 * Photo, edit and delete are in the "⋯" menu.
 */
const FlashcardTile = ({ card, now }: FlashcardTileProps) => {
  const { t } = useTranslation();
  const router = useRouter();
  const translateTo = useSettingsStore((state) => state.translateTo);
  const isPainting = useFlashcardStore((state) => !!state.paintingImages[card.id]);
  const imageWaitUntil = useFlashcardStore((state) => state.imageWaits[card.id]);
  const isTranslating = useFlashcardStore((state) => !!state.translatingCards[card.id]);
  const translateError = useFlashcardStore((state) => state.translateErrors[card.id]);
  const generateImage = useFlashcardStore((state) => state.generateImage);
  const translate = useFlashcardStore((state) => state.translate);
  const remove = useFlashcardStore((state) => state.remove);
  const isSpeaking = useSpeechStore((state) => state.speakingId === card.id);
  const speak = useSpeechStore((state) => state.speak);
  const stopSpeaking = useSpeechStore((state) => state.stop);
  // The language of the book's text, so the voice reads it with the right accent.
  const language = useTranscriptStore((state) => state.transcripts[card.bookId]?.languageCode);
  const [isTranslated, setIsTranslated] = useState(false);

  const translation = card.translations?.[translateTo];
  const hasPhotoArea = isPainting || !!card.image;
  // Photos picked from the phone are saved with seed 0. Only generated images get the AI label.
  const isGeneratedImage = !!card.image && card.image.seed !== 0;
  const hasImageWait = !!imageWaitUntil;
  const waitMinutes = hasImageWait ? Math.max(1, Math.ceil((imageWaitUntil - now) / MINUTE_MS)) : 0;

  const handleToggleTranslation = (): void => {
    if (!isTranslated && !translation) void translate(card.id, translateTo);
    setIsTranslated((value) => !value);
  };

  const handleRemove = async (): Promise<void> => {
    const isConfirmed = await confirmDestructive({
      title: t('flashcards.deleteConfirmTitle'),
      message: t('flashcards.deleteConfirmMessage'),
      confirmLabel: t('common.delete'),
    });
    if (isConfirmed) {
      if (isSpeaking) stopSpeaking();
      remove(card.id);
    }
  };

  const handleListen = (): void => {
    if (isSpeaking) stopSpeaking();
    else if (isTranslated && translation) speak(card.id, translation, translateTo);
    else speak(card.id, card.text, language);
  };

  const photoLabel = (): string => {
    if (isPainting) return t('flashcards.photoPainting');
    return card.image ? t('flashcards.photoNew') : t('flashcards.photoPaint');
  };

  return (
    <Card p={0} flex>
      <View style={styles.clip}>
        {isPainting && (
          <Box center bg="surface200" style={styles.photo} accessible accessibilityRole="progressbar" accessibilityLabel={t('flashcards.paintingPhoto')}>
            <Spinner />
          </Box>
        )}
        {!isPainting && !!card.image && (
          <View>
            <Cover uri={coverService.imageUri(card.image)} aspectRatio={1} radius="none" />
            {isGeneratedImage && (
              <View style={styles.badge}>
                <Tag label={t('flashcards.aiTag')} tone="glass" />
              </View>
            )}
          </View>
        )}

        <Tap
          onPress={handleToggleTranslation}
          accessibilityLabel={isTranslated && !!translation ? `${card.text}. ${translation}` : card.text}
          accessibilityHint={isTranslated ? t('flashcards.hidesTranslation') : t('flashcards.showsTranslationIn', { language: languageName(translateTo) })}
          flex
          gap={2}
          p={3}
          style={styles.body}>
          <Text numberOfLines={card.image ? 5 : 8} style={!hasPhotoArea && styles.besideMore}>
            {`“${card.text}”`}
          </Text>
          {isTranslated && (
            <>
              <Divider />
              {!translation && isTranslating && <Spinner />}
              {!!translation && (
                <Text color="inkMuted" numberOfLines={6}>
                  {translation}
                </Text>
              )}
              <Box row align="center" gap={1}>
                <Icon as={Globe} size={12} color="inkSubtle" />
                <Text variant="caption" color="inkSubtle">
                  {languageName(translateTo)}
                </Text>
              </Box>
            </>
          )}
        </Tap>

        {hasImageWait && (
          <Box row gap={1} p={2} bg="surface100" radius="sm" style={styles.notice}>
            <Icon as={Clock} size={14} color="inkMuted" />
            <Text variant="caption" color="inkMuted" flex>
              {t('flashcards.nextFreeImage', { count: waitMinutes })}
            </Text>
          </Box>
        )}
        {isTranslated && !!translateError && (
          <Text variant="caption" color="danger" numberOfLines={3} style={styles.notice}>
            {translateError}
          </Text>
        )}

        <Box row gap={2} px={3} pb={3}>
          <IconButton
            icon={isSpeaking ? VolumeX : Volume2}
            variant={isSpeaking ? 'ink' : 'neutral'}
            size={ROUND_BUTTON_SIZE}
            onPress={handleListen}
            accessibilityLabel={isSpeaking ? t('flashcards.stopReading') : t('flashcards.readAloud')}
          />
          <IconButton
            icon={Languages}
            variant={isTranslated ? 'ink' : 'neutral'}
            size={ROUND_BUTTON_SIZE}
            selected={isTranslated}
            onPress={handleToggleTranslation}
            accessibilityLabel={isTranslated ? t('flashcards.hideTranslation') : t('flashcards.translateTo', { language: languageName(translateTo) })}
          />
        </Box>

        <View style={styles.more}>
          <Menu
            items={[
              { key: 'photo', label: photoLabel(), icon: ImagePlus, disabled: isPainting, onPress: () => void generateImage(card.id) },
              { key: 'edit', label: t('common.edit'), icon: Pencil, onPress: () => router.navigate({ pathname: '/flashcard', params: { id: card.id } }) },
              { key: 'delete', label: t('common.delete'), icon: Trash2, isDanger: true, onPress: () => void handleRemove() },
            ]}
            trigger={(open) => (
              <IconButton
                icon={Ellipsis}
                // Glass only over a picture. On the white card the button is a plain neutral one.
                variant={hasPhotoArea ? 'glass' : 'neutral'}
                size={ROUND_BUTTON_SIZE}
                onPress={open}
                accessibilityLabel={t('flashcards.options')}
              />
            )}
          />
        </View>
      </View>
    </Card>
  );
};

/** Flashcards in a two-column grid in the Library tab: how many are left to study, a Study button, then the cards. */
export const FlashcardList = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const bottomSpace = useBottomSpace();
  const { touch } = useAudience();
  const now = useNow();
  const library = useFlashcardStore((state) => state.cards);
  const collectionId = useFlashcardStore((state) => state.selectedCollectionId);
  const selectCollection = useFlashcardStore((state) => state.selectCollection);
  const cards = cardsInCollection(library, collectionId);
  const progress = useLearningStore((state) => state.progress);
  // The swipe deck: every card not known yet.
  const dueCards = buildDeck(cards, progress, 'all').length;
  const kidsMode = useSettingsStore((state) => state.kidsMode);
  const imageProviderOrder = useSettingsStore((state) => state.imageProviderOrder);
  const connectedAiIds = useSettingsStore((state) => state.connectedAiIds);
  const nextPainter = paintingOrderFor({ imageProviderOrder, connectedAiIds, isSafe: kidsMode })[0];

  // Leaving the list stops a sentence being read.
  useEffect(() => () => useSpeechStore.getState().stop(), []);

  return (
    <FlatList
      data={cards}
      extraData={now}
      keyExtractor={(card) => card.id}
      numColumns={2}
      showsVerticalScrollIndicator={false}
      // Room for the floating "+" of the Library under the last row.
      contentContainerStyle={[styles.list, { paddingBottom: bottomSpace + touch + space[4] }]}
      columnWrapperStyle={styles.columns}
      ListHeaderComponent={
        <Box gap={3}>
        <CollectionPicker value={collectionId} onChange={selectCollection} allowCreate />
        <CsvImportButton collectionId={collectionId} />
        {cards.length > 0 && (
          <Box row align="center" justify="between" gap={3}>
            <Box flex row wrap align="center" gap={2}>
              {dueCards > 0 ? (
                <Tag label={t('flashcards.toStudy', { count: dueCards })} tone="sun" />
              ) : (
                <Text variant="caption" color="inkSubtle">
                  {t('flashcards.allKnown')}
                </Text>
              )}
              {/* The AI that paints the next photo: the first one ready in Profile > AI order. */}
              {!!nextPainter && <Tag label={nextPainter.name} icon={Sparkles} />}
            </Box>
            <Button
              label={t('flashcards.study')}
              icon={GraduationCap}
              variant={dueCards > 0 ? 'primary' : 'neutral'}
              onPress={() => router.navigate({ pathname: '/study', params: { collectionId } })}
            />
          </Box>
        )}
        </Box>
      }
      ListEmptyComponent={
        <Box center gap={3} py={7}>
          <Dunkey mood="neutral" />
          <Text color="inkMuted" align="center">
            {t('flashcards.empty')}
          </Text>
        </Box>
      }
      renderItem={({ item, index }) => (
        <>
          <FlashcardTile card={item} now={now} />
          {/* A lone card on the last row keeps half the width. */}
          {index === cards.length - 1 && cards.length % 2 === 1 && <Box flex />}
        </>
      )}
    />
  );
};
