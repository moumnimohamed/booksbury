import { useRouter } from 'expo-router';
import { Ellipsis, Globe, ImagePlus, Pause, Pencil, Play, Trash2, Type } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { FlatList } from 'react-native';

import { Cover } from '@/components/audiobook/Cover';
import { Box } from '@/components/ui/box';
import { Center } from '@/components/ui/center';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { Icon } from '@/components/ui/icon';
import { Menu, MenuItem, MenuItemLabel } from '@/components/ui/menu';
import { Pressable } from '@/components/ui/pressable';
import { Spinner } from '@/components/ui/spinner';
import { Text } from '@/components/ui/text';
import { useBottomSpace } from '@/hooks/useBottomSpace';
import { useThemeColor } from '@/hooks/useThemeColor';
import { coverService } from '@/services/cover/coverService';
import { languageName } from '@/services/translation/translationService';
import { useFlashcardStore } from '@/store/flashcardStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useSpeechStore } from '@/store/speechStore';
import { useTranscriptStore } from '@/store/transcriptStore';
import type { Flashcard } from '@/types/flashcard';
import { confirmDestructive } from '@/utils/confirm';

/**
 * One flashcard in the grid: its photo and the passage. Tap it to see the
 * translation in the language chosen in Profile, tap again for the original.
 * Listen, translation, photo, edit and delete are in the "…" menu.
 */
function FlashcardTile({ card }: { card: Flashcard }) {
  const router = useRouter();
  const onPrimary = useThemeColor('primary-foreground');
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
      accessibilityLabel={translated && translation ? translation : card.text}
      accessibilityHint={translated ? 'Shows the original text' : `Shows the ${languageName(translateTo)} translation`}
      className={`flex-1 overflow-hidden rounded-2xl data-[active=true]:opacity-85 ${translated ? 'bg-primary' : 'bg-secondary'}`}>
      {card.image ? <Cover uri={coverService.imageUri(card.image)} aspectRatio={1} rounded="rounded-none" /> : null}
      <Box className="min-h-[120px] flex-1 gap-2 p-3">
        {translated && !translation ? (
          translating ? (
            <Center className="flex-1">
              <Spinner color={onPrimary} />
            </Center>
          ) : null
        ) : (
          <Text
            className={`${translated ? 'text-primary-foreground' : ''} ${card.image ? '' : 'pr-8'}`}
            numberOfLines={card.image ? 5 : 8}>
            {translated ? translation : `“${card.text}”`}
          </Text>
        )}
        {translated ? (
          <HStack className="mt-auto items-center gap-1">
            <Icon as={Globe} size="2xs" className="text-bar-muted" />
            <Text size="2xs" className="text-bar-muted">
              {languageName(translateTo)}
            </Text>
          </HStack>
        ) : null}
        {error ? (
          <Text size="xs" className="text-destructive" numberOfLines={2}>
            {error}
          </Text>
        ) : null}
      </Box>

      {/* The "…" menu sits on the top right corner of the card. */}
      <Box className="absolute right-2 top-2">
        <Menu
          placement="bottom right"
          trigger={(triggerProps) => (
            <Pressable
              {...triggerProps}
              hitSlop={10}
              accessibilityLabel="Flashcard options"
              className="h-8 w-8 items-center justify-center rounded-full bg-background data-[active=true]:opacity-70">
              <Icon as={Ellipsis} size="md" />
            </Pressable>
          )}>
          <MenuItem key="listen" textValue={speaking ? 'Stop' : 'Listen'} onPress={listen} className="gap-3">
            <Icon as={speaking ? Pause : Play} size="lg" />
            <MenuItemLabel>{speaking ? 'Stop' : 'Listen'}</MenuItemLabel>
          </MenuItem>
          <MenuItem key="translate" textValue="Translate" onPress={toggleTranslation} className="gap-3">
            <Icon as={Globe} size="lg" />
            <MenuItemLabel>{translated ? 'Show original' : `Translate to ${languageName(translateTo)}`}</MenuItemLabel>
          </MenuItem>
          <MenuItem key="photo" textValue="Photo" disabled={painting} onPress={() => void generateImage(card.id)} className="gap-3">
            <Icon as={ImagePlus} size="lg" />
            <MenuItemLabel>{painting ? 'Painting…' : card.image ? 'New photo' : 'Paint a photo'}</MenuItemLabel>
          </MenuItem>
          <MenuItem
            key="edit"
            textValue="Edit"
            onPress={() => router.navigate({ pathname: '/flashcard', params: { id: card.id } })}
            className="gap-3">
            <Icon as={Pencil} size="lg" />
            <MenuItemLabel>Edit</MenuItemLabel>
          </MenuItem>
          <MenuItem key="delete" textValue="Delete" onPress={() => void confirmRemove()} className="gap-3">
            <Icon as={Trash2} size="lg" className="text-destructive" />
            <MenuItemLabel className="text-destructive">Delete</MenuItemLabel>
          </MenuItem>
        </Menu>
      </Box>
    </Pressable>
  );
}

/** Flashcards in a two-column grid in the Library tab. Add and study from the floating "+". */
export function FlashcardList() {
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
      contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: bottomSpace + 72, gap: 12 }}
      columnWrapperStyle={{ gap: 12 }}
      ListEmptyComponent={
        <Center className="gap-2 py-12">
          <Box className="mb-1 h-16 w-16 items-center justify-center rounded-full bg-muted">
            <Icon as={Type} size="xl" />
          </Box>
          <Heading size="lg" className="font-heading font-normal">
            No flashcards yet
          </Heading>
          <Text className="text-center text-muted-foreground">Tap + to add one, or long-press a line in the reader.</Text>
        </Center>
      }
      renderItem={({ item, index }) => (
        <>
          <FlashcardTile card={item} />
          {/* A lone card on the last row keeps half the width. */}
          {index === cards.length - 1 && cards.length % 2 === 1 ? <Box className="flex-1" /> : null}
        </>
      )}
    />
  );
}
