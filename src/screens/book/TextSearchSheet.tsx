import { Search, SearchX, AlignLeft } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';

import { Box } from '@/components/ui/box';
import { Center } from '@/components/ui/center';
import { Heading } from '@/components/ui/heading';
import { Icon } from '@/components/ui/icon';
import { Input, InputField, InputIcon, InputSlot } from '@/components/ui/input';
import { Pressable } from '@/components/ui/pressable';
import { ScrollView } from '@/components/ui/scroll-view';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { playerService } from '@/services/audio/playerService';
import { useTranscriptStore } from '@/store/transcriptStore';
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

  const message = (icon: typeof Search, title: string, body?: string) => (
    <Center className="gap-2 py-8">
      <Icon as={icon} size="xl" className="text-muted-foreground" />
      <Heading size="md" className="font-heading font-normal">
        {title}
      </Heading>
      {body ? <Text className="text-center text-muted-foreground">{body}</Text> : null}
    </Center>
  );

  let body;
  if (segments.length === 0) {
    body = message(AlignLeft, 'No text yet', 'Get the text of this book first, from the reader.');
  } else if (term.length < 2) {
    body = <Text className="py-6 text-center text-muted-foreground">Type a word or a few to find them in the book.</Text>;
  } else if (results.length === 0) {
    body = message(SearchX, 'Not found', `"${term}" is not in the text.`);
  } else {
    body = (
      <>
        <Text size="sm" className="text-muted-foreground">
          {results.length >= 200 ? 'First 200 results' : `${results.length} ${results.length === 1 ? 'result' : 'results'}`}
        </Text>
        {results.map((index) => {
          const segment = segments[index];
          const part = snippet(segment.text, term);
          const chapter = book.chapters.length > 1 ? book.chapters[findChapterIndex(book.chapters, segment.startSec)] : undefined;
          return (
            <Pressable
              key={index}
              onPress={() => open(index)}
              accessibilityLabel={`${segment.text}. At ${formatClock(segment.startSec)}. Go there`}
              className="gap-0.5 border-b border-border py-3 data-[active=true]:opacity-60">
              <Text size="sm" className="text-muted-foreground" numberOfLines={1}>
                {chapter ? `${chapter.index + 1} · ${chapter.title} · ` : ''}
                {formatClock(segment.startSec)}
              </Text>
              <Text numberOfLines={3}>
                {part.before}
                <Text className="rounded bg-secondary">{part.match}</Text>
                {part.after}
              </Text>
            </Pressable>
          );
        })}
      </>
    );
  }

  return (
    <Box className="shrink">
      <VStack className="gap-3 px-4 pb-2 pt-3">
        <Heading size="xl" className="font-heading font-normal">
          Search in text
        </Heading>
        <Input className="h-12 rounded-full border-0 bg-secondary px-2">
          <InputSlot className="pl-2">
            <InputIcon as={Search} />
          </InputSlot>
          <InputField
            value={query}
            onChangeText={setQuery}
            placeholder="Words to find"
            accessibilityLabel="Search in the text"
            autoFocus
            autoCorrect={false}
            returnKeyType="search"
          />
        </Input>
      </VStack>
      <ScrollView className="grow-0" keyboardShouldPersistTaps="handled" contentContainerClassName="px-4 pb-6">
        {body}
      </ScrollView>
    </Box>
  );
}
