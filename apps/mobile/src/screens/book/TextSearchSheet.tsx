import type { LucideIcon } from 'lucide-react-native';
import AlignLeft from 'lucide-react-native/icons/align-left';
import Search from 'lucide-react-native/icons/search';
import SearchX from 'lucide-react-native/icons/search-x';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Box } from '@/components/ui/Box';
import { Divider } from '@/components/ui/Divider';
import { Icon } from '@/components/ui/Icon';
import { SheetScrollView } from '@/components/ui/SheetScrollView';
import { Tap } from '@/components/ui/Tap';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useTheme } from '@/hooks/useTheme';
import { playerService } from '@/services/audio/playerService';
import { useTranscriptStore } from '@/store/transcriptStore';
import { space } from '@/theme/tokens';
import type { Audiobook } from '@/types/audiobook';
import { findChapterIndex } from '@/utils/chapterParser';
import { searchSegments, snippet } from '@/utils/textSearch';
import { formatClock } from '@/utils/time';

const MESSAGE_ICON = 32;
/** `searchSegments` stops at this many results. */
const RESULT_LIMIT = 200;

const styles = StyleSheet.create({
  // The sheet is as tall as its content, up to its own limit: the results shrink and scroll inside it.
  sheet: { flexShrink: 1 },
  results: { flexGrow: 0 },
  resultsContent: { paddingHorizontal: space[4], paddingBottom: space[5] },
  result: { gap: space[1], paddingVertical: space[3] },
});

type TextSearchSheetProps = {
  book: Audiobook;
  onClose: () => void;
};

/**
 * Search the text of the book, from the book's "…" menu. Tapping a result
 * moves the audio there: the player shows the chapter being played, so it
 * switches to that chapter and scrolls to the line, which becomes the
 * spoken line.
 */
export const TextSearchSheet = ({ book, onClose }: TextSearchSheetProps) => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const transcript = useTranscriptStore((state) => state.transcripts[book.id]);
  const load = useTranscriptStore((state) => state.load);
  const [searchQuery, setSearchQuery] = useState('');
  const term = useDebouncedValue(searchQuery.trim(), 200);

  useEffect(() => {
    void load(book.id);
  }, [book.id, load]);

  const segments = useMemo(() => transcript?.segments ?? [], [transcript]);
  const results = useMemo(() => searchSegments(segments, term, RESULT_LIMIT), [segments, term]);

  const handleOpenResult = (index: number): void => {
    const segment = segments[index];
    if (!segment) return;
    void playerService.open(book.id, { positionSec: segment.startSec });
    onClose();
  };

  const message = (icon: LucideIcon, title: string, body?: string): ReactNode => (
    <Box center gap={2} py={6}>
      <Icon as={icon} size={MESSAGE_ICON} color="inkMuted" />
      <Text variant="headline" align="center">
        {title}
      </Text>
      {!!body && (
        <Text color="inkMuted" align="center">
          {body}
        </Text>
      )}
    </Box>
  );

  const resultsBody = (): ReactNode => {
    if (segments.length === 0) return message(AlignLeft, t('book.noTextTitle'), t('book.noTextBody'));
    if (term.length < 2) {
      return (
        <Box py={5}>
          <Text color="inkMuted" align="center">
            {t('book.searchPrompt')}
          </Text>
        </Box>
      );
    }
    if (results.length === 0) return message(SearchX, t('book.searchNotFoundTitle'), t('book.searchNotFoundBody', { term }));

    return (
      <>
        <Text variant="label" color="inkMuted">
          {results.length >= RESULT_LIMIT ? t('book.firstResults', { count: RESULT_LIMIT }) : t('book.results', { count: results.length })}
        </Text>
        {results.map((index, position) => {
          const segment = segments[index];
          const part = snippet(segment.text, term);
          const chapter = book.chapters.length > 1 ? book.chapters[findChapterIndex(book.chapters, segment.startSec)] : undefined;
          return (
            <View key={index}>
              {position > 0 && <Divider />}
              <Tap
                onPress={() => handleOpenResult(index)}
                accessibilityLabel={t('book.searchResultLabel', { text: segment.text, time: formatClock(segment.startSec) })}
                style={styles.result}>
                <Text variant="caption" color="inkSubtle" numberOfLines={1}>
                  {chapter ? `${chapter.index + 1} · ${chapter.title} · ` : ''}
                  {formatClock(segment.startSec)}
                </Text>
                <Text numberOfLines={3}>
                  {part.before}
                  <Text style={{ backgroundColor: colors.surface200 }}>{part.match}</Text>
                  {part.after}
                </Text>
              </Tap>
            </View>
          );
        })}
      </>
    );
  };

  return (
    <View style={styles.sheet}>
      <Box gap={3} px={4} pt={2} pb={2}>
        <Text variant="title" accessibilityRole="header">
          {t('book.searchInText')}
        </Text>
        <TextField
          pill
          icon={Search}
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder={t('book.searchPlaceholder')}
          accessibilityLabel={t('book.searchInText')}
          autoFocus
          autoCorrect={false}
          returnKeyType="search"
        />
      </Box>
      <SheetScrollView style={styles.results} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.resultsContent}>
        {resultsBody()}
      </SheetScrollView>
    </View>
  );
};
