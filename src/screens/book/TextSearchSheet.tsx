import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { EmptyState } from '@/components/ui/EmptyState';
import { TextField } from '@/components/ui/TextField';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { playerService } from '@/services/audio/playerService';
import { useTranscriptStore } from '@/store/transcriptStore';
import { useTheme } from '@/theme';
import type { Audiobook } from '@/types/audiobook';
import { findChapterIndex } from '@/utils/chapterParser';
import { searchSegments, snippet } from '@/utils/textSearch';
import { formatClock } from '@/utils/time';

type TextSearchSheetProps = {
  book: Audiobook;
  onClose: () => void;
};

/**
 * Search the text of the book, from the reader's "…" menu. Tapping a result
 * moves the audio there: the reader shows the chapter being played, so it
 * switches to that chapter and scrolls to the line, which is highlighted.
 */
export function TextSearchSheet({ book, onClose }: TextSearchSheetProps) {
  const { colors, dimensions, radius, spacing } = useTheme();
  const transcript = useTranscriptStore((state) => state.transcripts[book.id]);
  const load = useTranscriptStore((state) => state.load);
  const [query, setQuery] = useState('');
  const term = useDebouncedValue(query.trim(), 200);

  useEffect(() => {
    void load(book.id);
  }, [book.id, load]);

  const segments = useMemo(() => transcript?.segments ?? [], [transcript]);
  const results = useMemo(() => searchSegments(segments, term), [segments, term]);

  const open = (index: number): void => {
    const segment = segments[index];
    if (!segment) return;
    void playerService.open(book.id, { positionSec: segment.startSec });
    onClose();
  };

  let body;
  if (segments.length === 0) {
    body = <EmptyState icon="text" title="No text yet" message="Get the text of this book first, from the reader." />;
  } else if (term.length < 2) {
    body = (
      <AppText variant="body" color="textSecondary" align="center" style={{ paddingVertical: spacing.xl }}>
        Type a word or a few to find them in the book.
      </AppText>
    );
  } else if (results.length === 0) {
    body = <EmptyState icon="search" title="Not found" message={`"${term}" is not in the text.`} />;
  } else {
    body = (
      <>
        <AppText variant="caption" color="textSecondary">
          {results.length >= 200 ? 'First 200 results' : `${results.length} ${results.length === 1 ? 'result' : 'results'}`}
        </AppText>
        {results.map((index) => {
          const segment = segments[index];
          const part = snippet(segment.text, term);
          const chapter = book.chapters.length > 1 ? book.chapters[findChapterIndex(book.chapters, segment.startSec)] : undefined;
          return (
            <Pressable
              key={index}
              onPress={() => open(index)}
              accessibilityRole="button"
              accessibilityLabel={`${segment.text}. At ${formatClock(segment.startSec)}. Go there`}
              style={({ pressed }) => ({
                paddingVertical: spacing.md,
                borderBottomWidth: dimensions.borderWidth,
                borderBottomColor: colors.border,
                gap: spacing.xxs,
                opacity: pressed ? 0.6 : 1,
              })}>
              <AppText variant="caption" color="textSecondary" numberOfLines={1}>
                {chapter ? `${chapter.index + 1} · ${chapter.title} · ` : ''}
                {formatClock(segment.startSec)}
              </AppText>
              <AppText variant="body" numberOfLines={3}>
                {part.before}
                <Text style={{ backgroundColor: colors.surface, color: colors.textPrimary, borderRadius: radius.xs }}>
                  {part.match}
                </Text>
                {part.after}
              </AppText>
            </Pressable>
          );
        })}
      </>
    );
  }

  return (
    <View style={{ flexShrink: 1 }}>
      <View style={{ paddingHorizontal: spacing.screen, paddingTop: spacing.md, paddingBottom: spacing.sm, gap: spacing.md }}>
        <AppText variant="title" accessibilityRole="header">
          Search in text
        </AppText>
        <TextField
          icon="search"
          value={query}
          onChangeText={setQuery}
          placeholder="Words to find"
          accessibilityLabel="Search in the text"
          autoFocus
          autoCorrect={false}
          returnKeyType="search"
        />
      </View>
      <ScrollView
        style={{ flexGrow: 0 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: spacing.screen, paddingBottom: spacing.xl }}>
        {body}
      </ScrollView>
    </View>
  );
}
