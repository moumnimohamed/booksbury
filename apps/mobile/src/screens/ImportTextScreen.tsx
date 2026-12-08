import { useRouter } from 'expo-router';
import FileText from 'lucide-react-native/icons/file-text';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';

import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { textImportService, type ImportedText } from '@/services/import/textImportService';
import { useSettingsStore } from '@/store/settingsStore';
import { useTextBookStore } from '@/store/textBookStore';
import { space } from '@/theme/tokens';
import { APP_LANGUAGES, LANGUAGE_MARKS, type AppLanguage } from '@/utils/appLanguage';
import { errorMessage } from '@/utils/errors';

const PASTE_MIN_HEIGHT = 180;

const styles = StyleSheet.create({
  content: { gap: space[5], paddingHorizontal: space[4], paddingBottom: space[5] },
});

/**
 * Adds a text book to read aloud: pasted text, or a .txt or .epub file picked
 * on the phone. The title, author and language can be changed before adding.
 * Adding opens the reader in place of this modal.
 */
export const ImportTextScreen = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const appLanguage = useSettingsStore((state) => state.language);
  const [bookTitle, setBookTitle] = useState('');
  const [bookAuthor, setBookAuthor] = useState('');
  const [bookLanguage, setBookLanguage] = useState<AppLanguage>(appLanguage);
  const [pastedText, setPastedText] = useState('');
  const [pickedText, setPickedText] = useState<ImportedText | null>(null);
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isPickingFile, setIsPickingFile] = useState(false);
  const [isAddingBook, setIsAddingBook] = useState(false);

  const handlePickFile = async (): Promise<void> => {
    setIsPickingFile(true);
    setFileError(null);
    try {
      const imported = await textImportService.pickFile();
      if (!imported) return;
      setPickedText(imported);
      setBookTitle(imported.parsed.title);
      setBookAuthor(imported.parsed.author);
      if (imported.language) setBookLanguage(imported.language);
    } catch (error) {
      setFileError(errorMessage(error, t('ui.somethingWentWrong')));
    } finally {
      setIsPickingFile(false);
    }
  };

  const handlePasteInstead = (): void => {
    setPickedText(null);
    setFileError(null);
  };

  const handleChangePastedText = (value: string): void => {
    setPastedText(value);
    if (pasteError) setPasteError(null);
  };

  const handleAdd = async (): Promise<void> => {
    setIsAddingBook(true);
    const showError = pickedText ? setFileError : setPasteError;
    showError(null);
    try {
      const imported = pickedText ?? textImportService.fromPastedText(pastedText, bookTitle, bookAuthor);
      const parsed = { ...imported.parsed, title: bookTitle.trim() || imported.parsed.title, author: bookAuthor.trim() };
      const id = await useTextBookStore.getState().addBook(parsed, { language: bookLanguage, source: imported.source });
      router.replace({ pathname: '/read/[id]', params: { id } });
    } catch (error) {
      showError(errorMessage(error, t('ui.somethingWentWrong')));
    } finally {
      setIsAddingBook(false);
    }
  };

  const canAdd = !!pickedText || pastedText.trim().length > 0;

  return (
    <Screen header={<ScreenHeader leading="close" title={t('readAloud.importTitle')} />}>
      <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={styles.content}>
        <TextField
          label={t('readAloud.titleLabel')}
          value={bookTitle}
          onChangeText={setBookTitle}
          placeholder={t('readAloud.titlePlaceholder')}
          returnKeyType="next"
        />
        <TextField
          label={t('readAloud.authorLabel')}
          value={bookAuthor}
          onChangeText={setBookAuthor}
          placeholder={t('readAloud.authorPlaceholder')}
          autoCapitalize="words"
        />

        <Box gap={2}>
          <Text variant="label" color="inkMuted">
            {t('readAloud.languageLabel')}
          </Text>
          <SegmentedControl
            options={APP_LANGUAGES.map((language) => ({ key: language, label: LANGUAGE_MARKS[language].name }))}
            value={bookLanguage}
            onChange={setBookLanguage}
          />
          <Text variant="caption" color="inkSubtle">
            {t('readAloud.languageHint')}
          </Text>
        </Box>

        {pickedText ? (
          <Card gap={3}>
            <Box row align="center" gap={3}>
              <Icon as={FileText} color="inkMuted" />
              <Box flex gap={1}>
                <Text variant="headline" numberOfLines={2}>
                  {pickedText.parsed.title}
                </Text>
                <Text variant="caption" color="inkSubtle">
                  {t('readAloud.chaptersFound', { count: pickedText.parsed.chapters.length })}
                </Text>
              </Box>
            </Box>
            {!!fileError && (
              <Text variant="caption" color="danger">
                {fileError}
              </Text>
            )}
            <Box row wrap gap={2}>
              <Button variant="neutral" size="sm" label={t('readAloud.chooseOtherFile')} loading={isPickingFile} onPress={() => void handlePickFile()} />
              <Button variant="ghost" size="sm" label={t('readAloud.pasteInstead')} onPress={handlePasteInstead} />
            </Box>
          </Card>
        ) : (
          <Box gap={3}>
            <TextField
              label={t('readAloud.pasteLabel')}
              value={pastedText}
              onChangeText={handleChangePastedText}
              placeholder={t('readAloud.pastePlaceholder')}
              errorText={pasteError}
              multiline
              minHeight={PASTE_MIN_HEIGHT}
            />
            <Text variant="caption" color="inkSubtle" align="center">
              {t('readAloud.or')}
            </Text>
            <Button variant="neutral" icon={FileText} full label={t('readAloud.chooseFile')} loading={isPickingFile} onPress={() => void handlePickFile()} />
            {!!fileError && (
              <Text variant="caption" color="danger">
                {fileError}
              </Text>
            )}
          </Box>
        )}

        <Button variant="primary" full label={t('readAloud.addAndRead')} loading={isAddingBook} disabled={!canAdd} onPress={() => void handleAdd()} />
      </ScrollView>
    </Screen>
  );
};
