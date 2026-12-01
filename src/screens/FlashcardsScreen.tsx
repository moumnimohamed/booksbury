import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';

import { Cover } from '@/components/audiobook/Cover';
import { AppText } from '@/components/ui/AppText';
import { EmptyState } from '@/components/ui/EmptyState';
import { Icon } from '@/components/ui/Icon';
import { PopoverMenu } from '@/components/ui/PopoverMenu';
import { useBottomSpace } from '@/hooks/useBottomSpace';
import { coverService } from '@/services/cover/coverService';
import { languageName } from '@/services/translation/translationService';
import { useFlashcardStore } from '@/store/flashcardStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useSpeechStore } from '@/store/speechStore';
import { useTranscriptStore } from '@/store/transcriptStore';
import { useTheme } from '@/theme';
import type { Flashcard } from '@/types/flashcard';
import { confirmDestructive } from '@/utils/confirm';

/**
 * One flashcard in the grid: its photo and the passage. Tap it to see the
 * translation in the language chosen in Profile, tap again for the original.
 * Listen, translation, photo and delete are in the "…" menu.
 */
function FlashcardTile({ card }: { card: Flashcard }) {
  const router = useRouter();
  const { colors, radius, spacing } = useTheme();
  const translateTo = useSettingsStore((state) => state.translateTo);
  const painting = useFlashcardStore((state) => !!state.painting[card.id]);
  const imageError = useFlashcardStore((state) => state.errors[card.id]);
  const translating = useFlashcardStore((state) => !!state.translating[card.id]);
  const translateError = useFlashcardStore((state) => state.translateErrors[card.id]);
  const generateImage = useFlashcardStore((state) => state.generateImage);
  const translate = useFlashcardStore((state) => state.translate);
  const remove = useFlashcardStore((state) => state.remove);
  const speaking = useSpeechStore((state) => state.speakingId === card.id);
  const speak = useSpeechStore((state) => state.speak);
  const stopSpeaking = useSpeechStore((state) => state.stop);
  // The language of the book's text, so the voice reads it with the right accent.
  const language = useTranscriptStore((state) => state.transcripts[card.bookId]?.languageCode);
  const [translated, setTranslated] = useState(false);

  const translation = card.translations?.[translateTo];

  const toggleTranslation = (): void => {
    if (!translated && !translation) void translate(card.id, translateTo);
    setTranslated((value) => !value);
  };

  const confirmRemove = async (): Promise<void> => {
    const confirmed = await confirmDestructive({
      title: 'Delete this flashcard?',
      message: 'The card and its photo are removed from this device.',
      confirmLabel: 'Delete',
    });
    if (confirmed) {
      if (speaking) stopSpeaking();
      remove(card.id);
    }
  };

  // While translated, the voice reads the translation in its language.
  const listen = (): void => {
    if (speaking) stopSpeaking();
    else if (translated && translation) speak(card.id, translation, translateTo);
    else speak(card.id, card.text, language);
  };

  const error = translated ? translateError : imageError;

  return (
    <Pressable
      onPress={toggleTranslation}
      accessibilityRole="button"
      accessibilityLabel={translated && translation ? translation : card.text}
      accessibilityHint={translated ? 'Shows the original text' : `Shows the ${languageName(translateTo)} translation`}
      style={({ pressed }) => ({
        flex: 1,
        borderRadius: radius.lg,
        backgroundColor: translated ? colors.primary : colors.surface,
        overflow: 'hidden',
        opacity: pressed ? 0.85 : 1,
      })}>
      {card.image ? <Cover uri={coverService.imageUri(card.image)} aspectRatio={1} borderRadius={0} /> : null}
      <View style={{ flex: 1, padding: spacing.md, gap: spacing.sm, minHeight: 120 }}>
        {translated && !translation ? (
          translating ? <ActivityIndicator color={colors.textOnPrimary} style={{ flex: 1 }} /> : null
        ) : (
          <AppText
            variant="body"
            color={translated ? 'textOnPrimary' : 'textPrimary'}
            numberOfLines={card.image ? 5 : 8}
            // Leaves room for the "…" button when there is no photo above.
            style={{ paddingRight: card.image ? 0 : spacing.xl }}>
            {translated ? translation : `“${card.text}”`}
          </AppText>
        )}
        {translated ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: 'auto' }}>
            <Icon name="globe" size={14} color="iconOnBarMuted" />
            <AppText variant="micro" color="iconOnBarMuted">
              {languageName(translateTo)}
            </AppText>
          </View>
        ) : null}
        {error ? (
          <AppText variant="caption" color="error" numberOfLines={2}>
            {error}
          </AppText>
        ) : null}
      </View>

      {/* The "…" menu sits on the top right corner of the card. */}
      <View style={{ position: 'absolute', top: spacing.sm, right: spacing.sm }}>
        <PopoverMenu
          label="Flashcard options"
          items={[
            { icon: speaking ? 'pause' : 'play', label: speaking ? 'Stop' : 'Listen', onPress: listen },
            {
              icon: 'globe',
              label: translated ? 'Show original' : `Translate to ${languageName(translateTo)}`,
              onPress: toggleTranslation,
            },
            {
              icon: 'image',
              label: card.image ? 'New photo' : 'Paint a photo',
              loading: painting,
              onPress: () => void generateImage(card.id),
            },
            { icon: 'text', label: 'Edit', onPress: () => router.navigate({ pathname: '/flashcard', params: { id: card.id } }) },
            { icon: 'trash', label: 'Delete', tone: 'danger', onPress: () => void confirmRemove() },
          ]}
        />
      </View>
    </Pressable>
  );
}

/** Flashcards in a two-column grid in the Library tab. Add and study from the floating "+". */
export function FlashcardList() {
  const { spacing } = useTheme();
  const bottomSpace = useBottomSpace();
  const cards = useFlashcardStore((state) => state.cards);

  // Leaving the list stops a sentence being read.
  useEffect(() => () => useSpeechStore.getState().stop(), []);

  return (
    <FlatList
      data={cards}
      keyExtractor={(card) => card.id}
      numColumns={2}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: spacing.screen, paddingBottom: bottomSpace + 72, gap: spacing.md }}
      columnWrapperStyle={{ gap: spacing.md }}
      ListEmptyComponent={
        <EmptyState icon="text" title="No flashcards yet" message="Tap + to add one, or long-press a line in the reader." />
      }
      renderItem={({ item, index }) => (
        <>
          <FlashcardTile card={item} />
          {/* A lone card on the last row keeps half the width. */}
          {index === cards.length - 1 && cards.length % 2 === 1 ? <View style={{ flex: 1 }} /> : null}
        </>
      )}
    />
  );
}
