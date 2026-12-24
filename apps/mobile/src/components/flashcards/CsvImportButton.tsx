import { cardsInCollection } from '@booksbury/shared';
import { CsvError, MAX_COLLECTION_CARDS, MAX_CSV_BYTES, csvTranslationLanguage, parseCardCsv, planImport, type CsvCard } from '@booksbury/shared/csv';
import { File } from 'expo-file-system';
import FileUp from 'lucide-react-native/icons/file-up';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner-native';

import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { SheetScrollView } from '@/components/ui/SheetScrollView';
import { Text } from '@/components/ui/Text';
import { languageName } from '@/services/translation/translationService';
import { requireAccount } from '@/store/authStore';
import { useFlashcardStore } from '@/store/flashcardStore';
import { useSettingsStore } from '@/store/settingsStore';

const issues = {
  empty: 'flashcards.csvEmpty', limit: 'flashcards.csvLimit', length: 'flashcards.csvLength',
  missing: 'flashcards.csvMissing', format: 'flashcards.csvFormat',
} as const;

async function pickCsv() {
  const { getDocumentAsync } = await import('expo-document-picker');
  const result = await getDocumentAsync({ type: '*/*', multiple: false, copyToCacheDirectory: true });
  if (result.canceled) return null;
  const asset = result.assets[0];
  const file = new File(asset.uri);
  try {
    if (!/\.csv$/i.test(asset.name)) throw new CsvError('format');
    if ((asset.size ?? file.size) > MAX_CSV_BYTES) throw new CsvError('limit');
    return { name: asset.name, rows: parseCardCsv(await file.text()) };
  } finally {
    // The picker created this temporary copy specifically for the import.
    if (file.exists) file.delete();
  }
}

export function CsvImportButton({ collectionId }: { collectionId: string }) {
  const { t } = useTranslation();
  const [selectedFile, setSelectedFile] = useState<{ name: string; rows: CsvCard[] } | null>(null);
  const [previewPage, setPreviewPage] = useState(0);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [rateLimitWait, setRateLimitWait] = useState<number | null>(null);
  const [reading, setReading] = useState(false);
  const translateTo = useSettingsStore((state) => state.translateTo);
  const importCsv = useFlashcardStore((state) => state.importCsv);
  const cards = useFlashcardStore((state) => state.cards);
  const name = useFlashcardStore((state) => state.collections.find((item) => item.id === collectionId)?.name);
  const rows = selectedFile?.rows;
  const csvLanguage = rows ? csvTranslationLanguage(rows, translateTo) : translateTo;
  const collectionCards = cardsInCollection(cards, collectionId);
  const preview = rows && planImport(rows, collectionCards.map((card) => ({
    text: card.text, translation: card.translations?.[csvLanguage] ?? '',
  })));
  const overCollectionLimit = !!preview && collectionCards.length + preview.fresh.length > MAX_COLLECTION_CARDS;

  const choose = async () => {
    setReading(true);
    try {
      setSelectedFile(await pickCsv());
      setPreviewPage(0);
    } catch (cause) {
      toast.error(cause instanceof CsvError ? t(issues[cause.issue], { row: cause.row }) : t('flashcards.csvRead'));
    } finally {
      setReading(false);
    }
  };

  const confirm = async () => {
    if (!preview?.fresh.length || progress) return;
    if (overCollectionLimit) { toast.error(t('flashcards.csvCollectionLimit')); return; }
    const total = preview.fresh.length;
    setSelectedFile(null);
    setProgress({ done: 0, total });
    try {
      const result = await importCsv(preview.fresh, collectionId, csvLanguage, (done) => {
        setProgress({ done, total });
        setRateLimitWait(null);
      }, setRateLimitWait);
      if (result.error) {
        toast.error(t('flashcards.csvPartial', { total: result.saved.length }), {
          description: result.error instanceof Error ? result.error.message : t('flashcards.tryLater'),
        });
      } else toast.success(t('flashcards.csvSaved', { total: result.saved.length }));
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : t('flashcards.csvRead'));
    } finally {
      setProgress(null);
      setRateLimitWait(null);
    }
  };

  return (
    <Box gap={1}>
      <Button label={t('flashcards.importCsv')} icon={FileUp} loading={reading} disabled={!!progress}
        onPress={() => requireAccount(t('library.signInToAddFlashcards'), () => void choose())} />
      <Text variant="caption" color="inkMuted" align="center">
        {progress ? (rateLimitWait === null ? `${progress.done} / ${progress.total}`
          : t('flashcards.csvRateLimitWait', { seconds: rateLimitWait, done: progress.done, total: progress.total })) : t('flashcards.csvHint')}
      </Text>
      <Sheet isOpen={!!preview} onClose={() => setSelectedFile(null)}>
        {preview && (
          <SheetScrollView>
            <Box px={4} pb={5} gap={3}>
              <Text variant="title">{t('flashcards.csvDestination', { name: name ?? t('flashcards.defaultCollection') })}</Text>
              <Text variant="caption" color="inkMuted">{selectedFile?.name}</Text>
              <Text>{t('flashcards.csvSummary', { total: preview.fresh.length, skipped: preview.skipped })}</Text>
              <Text variant="caption" color="inkMuted">{t('flashcards.csvCollectionCount', { count: collectionCards.length })}</Text>
              {overCollectionLimit && <Text color="danger">{t('flashcards.csvCollectionLimit')}</Text>}
              <Text variant="label" color="inkMuted">{t('flashcards.translationLabel', { language: languageName(csvLanguage) })}</Text>
              <Text variant="caption" color="inkMuted">{t('flashcards.csvPreviewHint')}</Text>
              {preview.fresh.slice(previewPage * 20, (previewPage + 1) * 20).map((row, index) => (
                <Box key={index} p={3} radius="md" bg="surface100">
                  <Text>{row.text}</Text>
                  {!!row.translation && <Text color="inkMuted">{row.translation}</Text>}
                </Box>
              ))}
              {preview.fresh.length > 20 && <Box gap={2}>
                <Text variant="caption" align="center">{previewPage + 1} / {Math.ceil(preview.fresh.length / 20)}</Text>
                <Button label={t('flashcards.csvPrevious')} disabled={previewPage === 0} onPress={() => setPreviewPage((page) => page - 1)} />
                <Button label={t('flashcards.csvNext')} disabled={(previewPage + 1) * 20 >= preview.fresh.length} onPress={() => setPreviewPage((page) => page + 1)} />
              </Box>}
              <Button variant="primary" label={t('flashcards.csvSave', { total: preview.fresh.length })} disabled={!preview.fresh.length || overCollectionLimit} onPress={() => void confirm()} />
              <Button label={t('common.cancel')} onPress={() => setSelectedFile(null)} />
            </Box>
          </SheetScrollView>
        )}
      </Sheet>
    </Box>
  );
}
