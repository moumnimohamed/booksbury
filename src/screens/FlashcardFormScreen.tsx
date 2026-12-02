import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams } from 'expo-router';
import ImageIcon from 'lucide-react-native/icons/image';
import Sparkles from 'lucide-react-native/icons/sparkles';
import X from 'lucide-react-native/icons/x';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { Cover } from '@/components/audiobook/Cover';
import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Spinner } from '@/components/ui/Spinner';
import { Tag } from '@/components/ui/Tag';
import { Tap } from '@/components/ui/Tap';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useAudience } from '@/hooks/useAudience';
import { useGoBack } from '@/hooks/useGoBack';
import { useTheme } from '@/hooks/useTheme';
import { coverService } from '@/services/cover/coverService';
import { languageName, translationService } from '@/services/translation/translationService';
import { useFlashcardStore } from '@/store/flashcardStore';
import { useSettingsStore } from '@/store/settingsStore';
import { showToast } from '@/store/toastStore';
import { radius, space, typography } from '@/theme/tokens';
import type { BookCover } from '@/types/audiobook';
import { errorMessage } from '@/utils/errors';
import { XP } from '@/utils/rewards';

const PHOTO_ASPECT_RATIO = 16 / 10;
const REMOVE_BUTTON_SIZE = 36;

const styles = StyleSheet.create({
  content: { gap: space[4], paddingHorizontal: space[4] },
  emptySlot: {
    aspectRatio: PHOTO_ASPECT_RATIO,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[1],
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: radius.lg,
  },
  loadingOverlay: { alignItems: 'center', justifyContent: 'center', borderRadius: radius.lg, backgroundColor: 'rgba(0, 0, 0, 0.4)' },
  removeButton: { position: 'absolute', top: space[2], right: space[2] },
  aiTag: { position: 'absolute', left: space[2], bottom: space[2] },
  link: { textDecorationLine: 'underline' },
});

/**
 * Add or edit a flashcard, like in flashcard apps: the word or sentence, its
 * translation (typed, or filled in automatically) and a photo picked from
 * the phone or generated from the text. Opens as a modal from the Library.
 */
export const FlashcardFormScreen = () => {
  const goBack = useGoBack();
  const { colors } = useTheme();
  const { touch } = useAudience();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = useFlashcardStore((state) => (id ? state.cards.find((card) => card.id === id) : undefined));
  const create = useFlashcardStore((state) => state.create);
  const update = useFlashcardStore((state) => state.update);
  const translateTo = useSettingsStore((state) => state.translateTo);
  const isKidsMode = useSettingsStore((state) => state.kidsMode);

  const [cardText, setCardText] = useState(existing?.text ?? '');
  const [cardTranslation, setCardTranslation] = useState(existing?.translations?.[translateTo] ?? '');
  const [cardImage, setCardImage] = useState<BookCover | null>(existing?.image ?? null);
  const [pendingTask, setPendingTask] = useState<'photo' | 'generate' | 'translate' | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  // Keyboard height on Android, added under the form so every field can scroll above it.
  // iOS does the same natively (automaticallyAdjustKeyboardInsets on the scroll view).
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', (event) => setKeyboardHeight(event.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // A photo added here but not saved is deleted when the form closes.
  const initialImage = useRef(existing?.image ?? null);
  const latestImage = useRef(cardImage);
  const isSaved = useRef(false);
  useEffect(() => {
    latestImage.current = cardImage;
  }, [cardImage]);
  useEffect(
    () => () => {
      const last = latestImage.current;
      if (!isSaved.current && last && last.fileName !== initialImage.current?.fileName) coverService.discard(last);
    },
    [],
  );

  /** Replaces the photo, deleting the previous one if it was added in this form. */
  const replaceImage = (next: BookCover | null): void => {
    if (cardImage && cardImage.fileName !== initialImage.current?.fileName) coverService.discard(cardImage);
    setCardImage(next);
  };

  const handlePickPhoto = async (): Promise<void> => {
    setFormError(null);
    setPendingTask('photo');
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
      if (!result.canceled && result.assets[0]) replaceImage(coverService.saveImage(result.assets[0].uri, 'card'));
    } catch (caught) {
      setFormError(errorMessage(caught, 'The photo could not be added.'));
    } finally {
      setPendingTask(null);
    }
  };

  const handleGeneratePhoto = async (): Promise<void> => {
    if (!cardText.trim()) return;
    setFormError(null);
    setPendingTask('generate');
    try {
      replaceImage(await coverService.illustrate(cardText.trim(), 'card', isKidsMode));
    } catch (caught) {
      setFormError(errorMessage(caught, 'The photo could not be generated.'));
    } finally {
      setPendingTask(null);
    }
  };

  const handleAutoTranslate = async (): Promise<void> => {
    if (!cardText.trim()) return;
    setFormError(null);
    setPendingTask('translate');
    try {
      setCardTranslation(await translationService.translate(cardText.trim(), translateTo));
    } catch (caught) {
      setFormError(errorMessage(caught, 'The text could not be translated.'));
    } finally {
      setPendingTask(null);
    }
  };

  const handleSave = (): void => {
    const draft = { text: cardText, translation: cardTranslation, translateTo, image: cardImage };
    if (existing) {
      update(existing.id, draft);
    } else {
      create(draft);
      showToast('Saved to flashcards', { reward: `+${XP.cardCreated} XP` });
    }
    isSaved.current = true;
    goBack();
  };

  const hasText = cardText.trim().length > 0;
  const isPhotoLoading = pendingTask === 'photo' || pendingTask === 'generate';
  // Photos picked from the phone are saved with seed 0. Generated pictures always have one.
  const isImageGenerated = !!cardImage && cardImage.seed > 0;

  return (
    <Screen header={<ScreenHeader leading="close" title={existing ? 'Edit flashcard' : 'New flashcard'} />}>
      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={[styles.content, { paddingBottom: space[5] + keyboardHeight }]}>
        <Box gap={2}>
          {!!cardImage && (
            <View>
              <Cover uri={coverService.imageUri(cardImage)} aspectRatio={PHOTO_ASPECT_RATIO} radius="lg" />
              {isImageGenerated && (
                <View style={styles.aiTag}>
                  <Tag label="AI" tone="glass" />
                </View>
              )}
              {isPhotoLoading && (
                <View style={[StyleSheet.absoluteFill, styles.loadingOverlay]}>
                  <Box p={3} bg="glassFillStrong" radius="pill">
                    <Spinner color="ink" />
                  </Box>
                </View>
              )}
              <IconButton
                icon={X}
                variant="glass"
                size={REMOVE_BUTTON_SIZE}
                onPress={() => replaceImage(null)}
                accessibilityLabel="Remove photo"
                style={styles.removeButton}
              />
            </View>
          )}
          {!cardImage && (
            <View style={[styles.emptySlot, { borderColor: colors.lineStrong }]}>
              {isPhotoLoading ? (
                <Spinner size="large" />
              ) : (
                <>
                  <Icon as={ImageIcon} color="inkMuted" />
                  <Text variant="label" color="inkMuted">
                    No picture yet
                  </Text>
                </>
              )}
            </View>
          )}
          <Box row gap={2}>
            <Box flex>
              {/* No icon: two buttons share the width, and the label must fit on a narrow phone. */}
              <Button variant="ghost" full label="Choose photo" disabled={pendingTask !== null} onPress={() => void handlePickPhoto()} />
            </Box>
            <Box flex>
              {/* Neutral: the one yellow button of this form is Save. */}
              <Button
                variant="neutral"
                full
                icon={Sparkles}
                label="Generate"
                accessibilityLabel="Generate image"
                loading={pendingTask === 'generate'}
                disabled={!hasText || (pendingTask !== null && pendingTask !== 'generate')}
                onPress={() => void handleGeneratePhoto()}
              />
            </Box>
          </Box>
        </Box>

        <TextField
          label="Word or sentence"
          value={cardText}
          onChangeText={setCardText}
          placeholder="Call me Ishmael."
          autoFocus={!existing}
          multiline
          minHeight={112}
        />

        <Box gap={1}>
          <Box row align="center" justify="between" gap={3}>
            <Text variant="label" color="inkMuted" flex numberOfLines={1}>
              Translation ({languageName(translateTo)})
            </Text>
            <Tap
              row
              align="center"
              gap={1}
              disabled={!hasText || pendingTask !== null}
              hitSlop={Math.max(0, (touch - typography.label.lineHeight) / 2)}
              onPress={() => void handleAutoTranslate()}
              accessibilityLabel={`Translate to ${languageName(translateTo)}`}
              accessibilityState={{ disabled: !hasText || pendingTask !== null, busy: pendingTask === 'translate' }}>
              {pendingTask === 'translate' && <Spinner />}
              <Text variant="label" color="accentText" style={styles.link}>
                Auto
              </Text>
            </Tap>
          </Box>
          <TextField
            value={cardTranslation}
            onChangeText={setCardTranslation}
            placeholder="Optional"
            accessibilityLabel="Translation"
            multiline
            minHeight={80}
            // Brings the field above the keyboard once it has opened.
            onFocus={() => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 250)}
          />
        </Box>

        {!!formError && (
          <Text variant="caption" color="danger" align="center">
            {formError}
          </Text>
        )}

        <Button
          variant="primary"
          full
          label={existing ? 'Save' : `Save card · +${XP.cardCreated} XP`}
          disabled={!hasText || pendingTask !== null}
          onPress={handleSave}
        />
      </ScrollView>
    </Screen>
  );
};
