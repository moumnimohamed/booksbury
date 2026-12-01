import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';

import { Cover } from '@/components/audiobook/Cover';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { RoundIconButton } from '@/components/ui/RoundIconButton';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { TextField } from '@/components/ui/TextField';
import { coverService } from '@/services/cover/coverService';
import { languageName, translationService } from '@/services/translation/translationService';
import { useFlashcardStore } from '@/store/flashcardStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useTheme } from '@/theme';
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
  const { colors, radius, spacing } = useTheme();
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
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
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

  const autoButton = (
    <Pressable
      onPress={() => void autoTranslate()}
      disabled={!text.trim() || busy !== null}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={`Translate to ${languageName(translateTo)}`}
      style={({ pressed }) => ({ opacity: !text.trim() ? 0.4 : pressed ? 0.6 : 1 })}>
      {busy === 'translate' ? (
        <ActivityIndicator size="small" color={colors.accent} />
      ) : (
        <AppText variant="label" color="accent">
          Auto
        </AppText>
      )}
    </Pressable>
  );

  return (
    <Screen bottomInset>
      <ScreenHeader
        title={existing ? 'Edit flashcard' : 'New flashcard'}
        left={<RoundIconButton icon="close" label="Close" tone="plain" onPress={goBack} />}
      />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: spacing.screen, paddingBottom: spacing.xl, gap: spacing.lg }}>
        {/* Photo: picked from the phone or generated from the text. */}
        <View style={{ gap: spacing.sm }}>
          {image ? (
            <View>
              <Cover uri={coverService.imageUri(image)} aspectRatio={16 / 10} borderRadius={radius.lg} />
              <View style={{ position: 'absolute', top: spacing.sm, right: spacing.sm }}>
                <RoundIconButton icon="close" label="Remove photo" tone="light" size={36} onPress={() => replaceImage(null)} />
              </View>
            </View>
          ) : (
            <View
              style={{
                aspectRatio: 16 / 10,
                borderRadius: radius.lg,
                borderWidth: 1.5,
                borderStyle: 'dashed',
                borderColor: colors.border,
                alignItems: 'center',
                justifyContent: 'center',
                gap: spacing.xs,
              }}>
              {busy === 'photo' || busy === 'generate' ? (
                <ActivityIndicator color={colors.textSecondary} />
              ) : (
                <>
                  <Icon name="image" color="textSecondary" />
                  <AppText variant="caption" color="textSecondary">
                    No photo
                  </AppText>
                </>
              )}
            </View>
          )}
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Button label="Choose photo" icon="image" variant="secondary" size="compact" fill disabled={busy !== null} onPress={() => void pickPhoto()} />
            <Button
              label="Generate"
              icon="add"
              variant="secondary"
              size="compact"
              fill
              loading={busy === 'generate'}
              disabled={!text.trim() || (busy !== null && busy !== 'generate')}
              onPress={() => void generatePhoto()}
            />
          </View>
        </View>

        <TextField
          label="Word or sentence"
          value={text}
          onChangeText={setText}
          lines={3}
          placeholder="Call me Ishmael."
          autoFocus={!existing}
        />
        <TextField
          label={`Translation (${languageName(translateTo)})`}
          value={translation}
          onChangeText={setTranslation}
          lines={2}
          placeholder="Optional"
          trailing={autoButton}
        />

        {error ? (
          <AppText variant="caption" color="error" align="center">
            {error}
          </AppText>
        ) : null}

        <Button label={existing ? 'Save' : 'Add flashcard'} disabled={!text.trim() || busy !== null} onPress={save} />
      </ScrollView>
    </Screen>
  );
}
