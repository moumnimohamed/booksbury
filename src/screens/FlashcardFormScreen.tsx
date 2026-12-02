import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams } from 'expo-router';
import { Image as ImageIcon, ImagePlus, Sparkles, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';

import { Cover } from '@/components/audiobook/Cover';
import { Box } from '@/components/ui/box';
import { Button, ButtonIcon, ButtonSpinner, ButtonText } from '@/components/ui/button';
import { Center } from '@/components/ui/center';
import { HStack } from '@/components/ui/hstack';
import { Icon } from '@/components/ui/icon';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Spinner } from '@/components/ui/spinner';
import { Text } from '@/components/ui/text';
import { Textarea, TextareaInput } from '@/components/ui/textarea';
import { VStack } from '@/components/ui/vstack';
import { useThemeColor } from '@/hooks/useThemeColor';
import { coverService } from '@/services/cover/coverService';
import { languageName, translationService } from '@/services/translation/translationService';
import { useFlashcardStore } from '@/store/flashcardStore';
import { useSettingsStore } from '@/store/settingsStore';
import type { BookCover } from '@/types/audiobook';

import { useGoBack } from './book/useGoBack';

const messageOf = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message.length > 0 ? error.message : fallback;

/**
 * Add or edit a flashcard, like in flashcard apps: the word or sentence, its
 * translation (typed, or filled in automatically) and a photo picked from
 * the phone or generated from the text. Opens as a modal from the Library.
 */
export function FlashcardFormScreen() {
  const goBack = useGoBack();
  const muted = useThemeColor('muted-foreground');
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = useFlashcardStore((state) => (id ? state.cards.find((card) => card.id === id) : undefined));
  const create = useFlashcardStore((state) => state.create);
  const update = useFlashcardStore((state) => state.update);
  const translateTo = useSettingsStore((state) => state.translateTo);

  const [text, setText] = useState(existing?.text ?? '');
  const [translation, setTranslation] = useState(existing?.translations?.[translateTo] ?? '');
  const [image, setImage] = useState<BookCover | null>(existing?.image ?? null);
  const [busy, setBusy] = useState<'photo' | 'generate' | 'translate' | null>(null);
  const [error, setError] = useState<string | null>(null);

  // A photo added here but not saved is deleted when the form closes.
  const initialImage = useRef(existing?.image ?? null);
  const current = useRef(image);
  const saved = useRef(false);
  useEffect(() => {
    current.current = image;
  }, [image]);
  useEffect(
    () => () => {
      const last = current.current;
      if (!saved.current && last && last.fileName !== initialImage.current?.fileName) coverService.discard(last);
    },
    [],
  );

  /** Replaces the photo, deleting the previous one if it was added in this form. */
  const replaceImage = (next: BookCover | null): void => {
    if (image && image.fileName !== initialImage.current?.fileName) coverService.discard(image);
    setImage(next);
  };

  const pickPhoto = async (): Promise<void> => {
    setError(null);
    setBusy('photo');
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
      if (!result.canceled && result.assets[0]) replaceImage(coverService.saveImage(result.assets[0].uri, 'card'));
    } catch (caught) {
      setError(messageOf(caught, 'The photo could not be added.'));
    } finally {
      setBusy(null);
    }
  };

  const generatePhoto = async (): Promise<void> => {
    if (!text.trim()) return;
    setError(null);
    setBusy('generate');
    try {
      replaceImage(await coverService.illustrate(text.trim(), 'card'));
    } catch (caught) {
      setError(messageOf(caught, 'The photo could not be generated.'));
    } finally {
      setBusy(null);
    }
  };

  const autoTranslate = async (): Promise<void> => {
    if (!text.trim()) return;
    setError(null);
    setBusy('translate');
    try {
      setTranslation(await translationService.translate(text.trim(), translateTo));
    } catch (caught) {
      setError(messageOf(caught, 'The text could not be translated.'));
    } finally {
      setBusy(null);
    }
  };

  const save = (): void => {
    const draft = { text, translation, translateTo, image };
    if (existing) update(existing.id, draft);
    else create(draft);
    saved.current = true;
    goBack();
  };

  const hasText = text.trim().length > 0;

  return (
    <SafeAreaView className="flex-1 bg-background">
      <HStack className="items-center gap-3 px-4 pb-4 pt-2">
        <Button size="icon" variant="secondary" className="h-12 w-12 rounded-full" onPress={goBack} accessibilityLabel="Close">
          <ButtonIcon as={X} className="h-6 w-6" />
        </Button>
        <Text className="flex-1 text-center font-label" accessibilityRole="header">
          {existing ? 'Edit flashcard' : 'New flashcard'}
        </Text>
        <Box className="w-12" />
      </HStack>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-4 px-4 pb-6">
        {/* Photo: picked from the phone or generated from the text. */}
        <VStack className="gap-2">
          {image ? (
            <Box>
              <Cover uri={coverService.imageUri(image)} aspectRatio={16 / 10} rounded="rounded-2xl" />
              <Button
                size="icon"
                variant="outline"
                className="absolute right-2 top-2 h-9 w-9 rounded-full"
                onPress={() => replaceImage(null)}
                accessibilityLabel="Remove photo">
                <ButtonIcon as={X} />
              </Button>
            </Box>
          ) : (
            <Center className="gap-1 rounded-2xl border-[1.5px] border-dashed border-border" style={{ aspectRatio: 16 / 10 }}>
              {busy === 'photo' || busy === 'generate' ? (
                <Spinner color={muted} />
              ) : (
                <>
                  <Icon as={ImageIcon} size="xl" className="text-muted-foreground" />
                  <Text size="sm" className="text-muted-foreground">
                    No photo
                  </Text>
                </>
              )}
            </Center>
          )}
          <HStack className="gap-2">
            <Button variant="secondary" className="flex-1 rounded-full" isDisabled={busy !== null} onPress={() => void pickPhoto()}>
              <ButtonIcon as={ImagePlus} />
              <ButtonText>Choose photo</ButtonText>
            </Button>
            <Button
              variant="secondary"
              className="flex-1 rounded-full"
              isDisabled={!hasText || (busy !== null && busy !== 'generate')}
              onPress={() => void generatePhoto()}>
              {busy === 'generate' ? <ButtonSpinner /> : <ButtonIcon as={Sparkles} />}
              <ButtonText>Generate</ButtonText>
            </Button>
          </HStack>
        </VStack>

        <VStack className="gap-1">
          <Text size="sm" className="text-muted-foreground">
            Word or sentence
          </Text>
          <Textarea className="h-28 rounded-2xl border-0 bg-secondary">
            <TextareaInput value={text} onChangeText={setText} placeholder="Call me Ishmael." autoFocus={!existing} accessibilityLabel="Word or sentence" />
          </Textarea>
        </VStack>

        <VStack className="gap-1">
          <HStack className="items-center justify-between">
            <Text size="sm" className="text-muted-foreground">
              Translation ({languageName(translateTo)})
            </Text>
            <Button variant="link" size="sm" isDisabled={!hasText || busy !== null} onPress={() => void autoTranslate()} accessibilityLabel={`Translate to ${languageName(translateTo)}`}>
              {busy === 'translate' ? <ButtonSpinner /> : null}
              <ButtonText className="text-brand">Auto</ButtonText>
            </Button>
          </HStack>
          <Textarea className="h-20 rounded-2xl border-0 bg-secondary">
            <TextareaInput value={translation} onChangeText={setTranslation} placeholder="Optional" accessibilityLabel="Translation" />
          </Textarea>
        </VStack>

        {error ? <Text size="sm" className="text-center text-destructive">{error}</Text> : null}

        <Button size="lg" className="h-12 rounded-full" isDisabled={!hasText || busy !== null} onPress={save}>
          <ButtonText>{existing ? 'Save' : 'Add flashcard'}</ButtonText>
        </Button>
      </ScrollView>
    </SafeAreaView>
  );
}
