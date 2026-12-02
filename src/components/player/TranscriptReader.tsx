import { useRouter } from 'expo-router';
import { AlignLeft, Check, X } from 'lucide-react-native';
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Platform, TextInput, type LayoutChangeEvent, type TextStyle } from 'react-native';

import { Box } from '@/components/ui/box';
import { Button, ButtonIcon, ButtonText } from '@/components/ui/button';
import { Center } from '@/components/ui/center';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { Icon } from '@/components/ui/icon';
import { Progress, ProgressFilledTrack } from '@/components/ui/progress';
import { ScrollView } from '@/components/ui/scroll-view';
import { Spinner } from '@/components/ui/spinner';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { layout } from '@/constants/layout';
import { readerColors } from '@/constants/readerColors';
import { useBookProgress } from '@/hooks/useLibrary';
import { useReaderStyle, type ReaderPage } from '@/hooks/useReaderStyle';
import { playerService } from '@/services/audio/playerService';
import { useFlashcardStore } from '@/store/flashcardStore';
import { usePlayerStore } from '@/store/playerStore';
import { useTranscriptStore } from '@/store/transcriptStore';
import type { Audiobook } from '@/types/audiobook';
import type { TranscriptSegment } from '@/types/youtube';
import { chunkSegments, findSegmentIndex } from '@/utils/captionParser';
import { findChapterIndex } from '@/utils/chapterParser';
import { blockText, chapterBounds, linesInSelection, segmentRange } from '@/utils/chapterText';

/** Seconds of speech per block. Blocks are the unit of layout, re-rendering and text selection. */
const BLOCK_SEC = 45;
/** Space kept above the current block when the text follows the audio. */
const FOLLOW_OFFSET = 48;

type TextRange = { start: number; end: number };

/**
 * The block being selected with the system text selection. `range` follows
 * the native selection. `kept` is the last selection that was not empty: the
 * phone clears the selection when focus moves to the Save button, just
 * before the tap arrives, so saving reads `kept`.
 */
type Selecting = { block: number; range: TextRange; kept: TextRange | null };

const isEmpty = (range: TextRange): boolean => range.start === range.end;

type BlockProps = {
  index: number;
  segments: TranscriptSegment[];
  first: number;
  last: number;
  /** Segment being spoken, or `-1` when it is not in this block. */
  active: number;
  onPressSegment: (index: number) => void;
  onLongPressSegment: (index: number) => void;
  onBlockLayout: (index: number, y: number) => void;
  /** Font, size and spacing from the reader's text settings. */
  textStyle: TextStyle;
  page: ReaderPage;
};

/**
 * One block of text. The lines are nested spans of a single text view, so a
 * block costs one native view however many lines it holds. Memoised: only the
 * blocks whose highlight changes re-render while the audio plays. Each span
 * carries the page font and color, because the gluestack Text sets its own.
 */
const Block = memo(function Block({
  index,
  segments,
  first,
  last,
  active,
  onPressSegment,
  onLongPressSegment,
  onBlockLayout,
  textStyle,
  page,
}: BlockProps) {
  const span: TextStyle = { fontFamily: textStyle.fontFamily, fontSize: textStyle.fontSize, color: page.text };
  const lines = Array.from({ length: last - first + 1 }, (_, offset) => {
    const i = first + offset;
    return (
      <Text
        key={i}
        suppressHighlighting
        onPress={() => onPressSegment(i)}
        onLongPress={() => onLongPressSegment(i)}
        style={[
          span,
          // The line being spoken: black background, white text (inverted on the dark page).
          i === active ? { backgroundColor: page.highlightBackground, color: page.highlightText } : null,
        ]}>
        {segments[i].text}
        {/* The space stays outside the highlight, so lines do not run together. */}
        <Text style={[span, i === active ? { backgroundColor: page.background } : null]}> </Text>
      </Text>
    );
  });
  return (
    <Text onLayout={(event: LayoutChangeEvent) => onBlockLayout(index, event.nativeEvent.layout.y)} style={textStyle}>
      {lines}
    </Text>
  );
});

type SelectableBlockProps = {
  index: number;
  text: string;
  range: TextRange;
  onSelect: (range: TextRange) => void;
  onBlockLayout: (index: number, y: number) => void;
  textStyle: TextStyle;
};

/**
 * The same block drawn as read-only system text, so the phone's own
 * selection works: blue highlight, drag handles and the Copy, Share and
 * Look Up menu. React Native's TextInput is the only view with that
 * selection on both iOS and Android (gluestack has no selectable text).
 * Edits are thrown away at once.
 */
function SelectableBlock({ index, text, range, onSelect, onBlockLayout, textStyle }: SelectableBlockProps) {
  // Remounting puts the text back if "Cut" or "Paste" changed it.
  const [version, setVersion] = useState(0);
  return (
    <Box onLayout={(event: LayoutChangeEvent) => onBlockLayout(index, event.nativeEvent.layout.y)}>
      <TextInput
        key={version}
        value={text}
        multiline
        autoFocus
        scrollEnabled={false}
        showSoftInputOnFocus={false}
        caretHidden
        autoCorrect={false}
        spellCheck={false}
        selection={range}
        onSelectionChange={(event) => onSelect(event.nativeEvent.selection)}
        onChangeText={() => setVersion((value) => value + 1)}
        selectionColor={Platform.OS === 'ios' ? readerColors.selectionHandle : readerColors.selectionHighlight}
        selectionHandleColor={readerColors.selectionHandle}
        textAlignVertical="top"
        accessibilityLabel="Selectable text"
        style={[textStyle, { padding: 0, margin: 0, borderWidth: 0 }]}
      />
    </Box>
  );
}

type ChapterPageProps = {
  book: Audiobook;
  segments: TranscriptSegment[];
  /** Indexes of the chapter's lines in `segments`. */
  first: number;
  last: number;
};

/**
 * The text of one chapter. Mounted again for each chapter (it is keyed by the
 * chapter), so the scroll position, selection and follow mode start fresh.
 */
function ChapterPage({ book, segments, first, last }: ChapterPageProps) {
  const router = useRouter();
  const { text: textStyle, page, margin } = useReaderStyle();
  const addFlashcard = useFlashcardStore((state) => state.add);
  const savedPosition = useBookProgress(book.id)?.positionSec ?? 0;

  // Blocks hold global segment indexes, so taps and highlights need no mapping.
  const blocks = useMemo(
    () =>
      chunkSegments(segments.slice(first, last + 1), BLOCK_SEC).map((block) => ({
        first: block.first + first,
        last: block.last + first,
      })),
    [segments, first, last],
  );

  // Re-renders only when the spoken line changes, not on every position update.
  const activeIndex = usePlayerStore((state) => {
    const index = findSegmentIndex(segments, state.bookId === book.id ? state.positionSec : savedPosition);
    return index >= first && index <= last ? index : -1;
  });
  const seekCount = usePlayerStore((state) => (state.bookId === book.id ? state.seekCount : 0));

  const [selecting, setSelecting] = useState<Selecting | null>(null);
  const [follow, setFollow] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  // A jump in the audio (waveform, skip, chapter, tapped line) brings the text back to the voice.
  const [seenSeek, setSeenSeek] = useState(seekCount);
  if (seekCount !== seenSeek) {
    setSeenSeek(seekCount);
    setFollow(true);
  }

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const blockY = useRef<number[]>([]);
  const followedBlock = useRef(-1);
  const scrolledForSeek = useRef(seekCount);
  /** Block to scroll to as soon as it has been laid out. */
  const pendingBlock = useRef(-1);
  // Read by the stable press handlers below, so the blocks keep their memoisation.
  const selectingRef = useRef(selecting);
  useEffect(() => {
    selectingRef.current = selecting;
  }, [selecting]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 2500);
    return () => clearTimeout(timer);
  }, [notice]);

  const activeBlock = activeIndex < 0 ? -1 : blocks.findIndex((block) => block.last >= activeIndex);

  const scrollToBlock = useCallback((block: number, animated: boolean): boolean => {
    const y = blockY.current[block];
    if (y === undefined) return false;
    scrollRef.current?.scrollTo({ y: Math.max(0, y - FOLLOW_OFFSET), animated });
    return true;
  }, []);

  useEffect(() => {
    if (!follow || selecting || activeBlock < 0) return;
    const jumped = scrolledForSeek.current !== seekCount;
    if (!jumped && followedBlock.current === activeBlock) return;
    followedBlock.current = activeBlock;
    scrolledForSeek.current = seekCount;
    // On a new page the blocks are not measured yet: scroll once they are.
    if (!scrollToBlock(activeBlock, true)) pendingBlock.current = activeBlock;
  }, [activeBlock, follow, selecting, seekCount, scrollToBlock]);

  // New font or size: the blocks move, so scroll back to the spoken line once they are laid out again.
  useEffect(() => {
    if (activeBlock >= 0) pendingBlock.current = activeBlock;
    // Only the text style triggers this, not playback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [textStyle]);

  const onPressSegment = useCallback(
    (index: number) => {
      // A tap elsewhere while selecting only ends the selection.
      if (selectingRef.current) {
        setSelecting(null);
        return;
      }
      const segment = segments[index];
      if (segment) void playerService.open(book.id, { positionSec: segment.startSec });
    },
    [segments, book.id],
  );

  /** Long-press: switch that block to system selection, with the pressed line already selected. */
  const onLongPressSegment = useCallback(
    (index: number) => {
      const block = blocks.findIndex((candidate) => candidate.last >= index);
      if (block < 0) return;
      const { starts } = blockText(segments, blocks[block].first, blocks[block].last);
      const start = starts[index - blocks[block].first];
      setNotice(null);
      const range = { start, end: start + segments[index].text.length };
      setSelecting({ block, range, kept: range });
    },
    [blocks, segments],
  );

  const onBlockLayout = useCallback(
    (index: number, y: number) => {
      blockY.current[index] = y;
      if (pendingBlock.current === index) {
        pendingBlock.current = -1;
        scrollToBlock(index, false);
      }
    },
    [scrollToBlock],
  );

  const selectedBlock = selecting ? blocks[selecting.block] : undefined;
  const selectedText = useMemo(
    () => (selectedBlock ? blockText(segments, selectedBlock.first, selectedBlock.last) : null),
    [segments, selectedBlock],
  );
  const saveRange = selecting ? (isEmpty(selecting.range) ? selecting.kept : selecting.range) : null;
  const picked = saveRange && selectedBlock && selectedText ? linesInSelection(selectedText.starts, selectedBlock.first, saveRange) : null;

  /** Saves exactly the selected words, timed from the lines they come from. */
  const saveFlashcard = (): void => {
    if (!saveRange || !selectedText || !picked) return;
    const { start, end } = saveRange;
    const words = selectedText.text.slice(Math.min(start, end), Math.max(start, end)).trim();
    const lastSegment = segments[picked.to];
    addFlashcard({
      bookId: book.id,
      bookTitle: book.title,
      text: words,
      startSec: segments[picked.from].startSec,
      endSec: lastSegment.startSec + lastSegment.durationSec,
    });
    setSelecting(null);
    setNotice('Saved · See flashcards');
  };

  return (
    <Box className="flex-1">
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        onScrollBeginDrag={() => setFollow(false)}
        contentContainerStyle={{ paddingHorizontal: margin, paddingBottom: layout.bottomFade, gap: 16 }}>
        {blocks.map((block, index) =>
          selecting?.block === index && selectedText ? (
            <SelectableBlock
              key={`select-${block.first}`}
              index={index}
              text={selectedText.text}
              range={selecting.range}
              onSelect={(range) =>
                setSelecting((current) => ({ block: index, range, kept: isEmpty(range) ? (current?.kept ?? null) : range }))
              }
              onBlockLayout={onBlockLayout}
              textStyle={textStyle}
            />
          ) : (
            <Block
              key={block.first}
              index={index}
              segments={segments}
              first={block.first}
              last={block.last}
              active={index === activeBlock ? activeIndex : -1}
              onPressSegment={onPressSegment}
              onLongPressSegment={onLongPressSegment}
              onBlockLayout={onBlockLayout}
              textStyle={textStyle}
              page={page}
            />
          ),
        )}
      </ScrollView>

      {/* Fade into the page above the controls, as in the Figma Text frame. */}
      <Box
        pointerEvents="none"
        className="absolute bottom-0 left-0 right-0"
        style={{ height: layout.bottomFade, backgroundImage: `linear-gradient(to bottom, ${page.background}00 0%, ${page.background} 85%)` }}
      />

      <Box pointerEvents="box-none" className="absolute bottom-2 left-4 right-4 items-center">
        {selecting ? (
          <HStack className="items-center gap-2 rounded-full bg-bar p-1">
            <Button size="sm" className="rounded-full bg-brand" isDisabled={!picked} onPress={saveFlashcard}>
              <ButtonText className="text-brand-foreground">Save flashcard</ButtonText>
            </Button>
            <Button size="sm" variant="secondary" className="rounded-full" onPress={() => setSelecting(null)}>
              <ButtonText>Done</ButtonText>
            </Button>
          </HStack>
        ) : notice ? (
          <Button
            size="sm"
            className="rounded-full"
            onPress={() => {
              setNotice(null);
              router.navigate({ pathname: '/library', params: { section: 'flashcards' } });
            }}>
            <ButtonIcon as={Check} />
            <ButtonText>{notice}</ButtonText>
          </Button>
        ) : !follow && activeBlock >= 0 ? (
          <Button
            size="sm"
            className="rounded-full"
            onPress={() => {
              followedBlock.current = -1;
              setFollow(true);
            }}>
            <ButtonText>Follow audio</ButtonText>
          </Button>
        ) : null}
      </Box>
    </Box>
  );
}

type TranscriptReaderProps = {
  book: Audiobook;
};

/**
 * The text of the chapter being played, as one flowing page. The line being
 * spoken has a black background and stays in view. When the chapter changes
 * (it plays on, or one is picked in the chapter list), the page changes with
 * it. Tap a line to jump to it. Long-press a line to select text with the
 * phone's own selection, then copy it or save it as a flashcard.
 */
export function TranscriptReader({ book }: TranscriptReaderProps) {
  const { page } = useReaderStyle();
  const transcript = useTranscriptStore((state) => state.transcripts[book.id]);
  const pending = useTranscriptStore((state) => !!state.pending[book.id]);
  const progress = useTranscriptStore((state) => state.progress[book.id]);
  const error = useTranscriptStore((state) => state.errors[book.id]);
  const load = useTranscriptStore((state) => state.load);
  const getText = useTranscriptStore((state) => state.getText);
  const cancel = useTranscriptStore((state) => state.cancel);
  const savedPosition = useBookProgress(book.id)?.positionSec ?? 0;
  const liveChapter = usePlayerStore((state) => (state.bookId === book.id ? state.chapterIndex : null));
  const liveDuration = usePlayerStore((state) => (state.bookId === book.id ? state.durationSec : 0));

  useEffect(() => {
    void load(book.id);
  }, [book.id, load]);

  const segments = useMemo(() => transcript?.segments ?? [], [transcript]);
  const chapterIndex = liveChapter ?? findChapterIndex(book.chapters, savedPosition);
  const totalSec = liveDuration > 0 ? liveDuration : book.durationSec;
  const range = useMemo(
    () => segmentRange(segments, chapterBounds(book.chapters, chapterIndex, totalSec)),
    [segments, book.chapters, chapterIndex, totalSec],
  );

  const making = pending && progress !== undefined;
  // The page keeps its own colors, so titles and messages use them too.
  const titleStyle = { color: page.text };
  const messageStyle = { color: page.muted };

  const message = (title: string, body?: string, action?: { label: string; onPress: () => void }, failed = false) => (
    <Center className="flex-1 gap-2 px-8">
      <Box className="mb-1 h-16 w-16 items-center justify-center rounded-full bg-muted">
        <Icon as={failed ? X : AlignLeft} size="xl" className={failed ? 'text-destructive' : 'text-foreground'} />
      </Box>
      <Heading size="lg" className="text-center font-heading font-normal" style={titleStyle}>
        {title}
      </Heading>
      {body ? (
        <Text className="text-center" style={messageStyle}>
          {body}
        </Text>
      ) : null}
      {action ? (
        <Button className="mt-3 h-12 rounded-full px-6" onPress={action.onPress}>
          <ButtonText>{action.label}</ButtonText>
        </Button>
      ) : null}
    </Center>
  );

  const working = (
    <Center className="flex-1 gap-3 px-8">
      {making ? null : <Spinner color={page.text} />}
      <Heading size="lg" className="text-center font-heading font-normal" style={titleStyle}>
        {making ? 'Making the text' : 'Getting the text'}
      </Heading>
      <Text className="text-center" style={messageStyle}>
        {making ? 'Listening to the audio on this phone.' : 'Reading the captions.'}
      </Text>
      {making ? (
        <VStack className="w-full gap-2">
          <Progress value={(progress ?? 0) * 100} className="h-1 bg-border">
            <ProgressFilledTrack className="bg-brand" />
          </Progress>
          <Button variant="ghost" className="rounded-full" onPress={() => cancel(book.id)}>
            <ButtonText>Stop</ButtonText>
          </Button>
        </VStack>
      ) : null}
    </Center>
  );

  if (!transcript || segments.length === 0) {
    if (pending) return working;
    return message(
      error ? 'No text yet' : 'Read along',
      error ?? 'Get the text of this book to follow it while you listen.',
      { label: error ? 'Try again' : 'Get the text', onPress: () => void getText(book.id) },
      !!error,
    );
  }

  if (!range) {
    // Speech-to-text works around the listener first, so this chapter comes soon.
    if (making) return working;
    const unfinished = transcript.source === 'whisper';
    return message(
      'No text in this chapter',
      unfinished ? error : undefined,
      unfinished ? { label: 'Make the text', onPress: () => void getText(book.id) } : undefined,
    );
  }

  return (
    <Box className="flex-1">
      <ChapterPage key={chapterIndex} book={book} segments={segments} first={range.first} last={range.last} />
      {making ? (
        <Text size="xs" className="pb-1 text-center" style={messageStyle}>
          Making the rest of the text… {Math.round((progress ?? 0) * 100)}%
        </Text>
      ) : null}
    </Box>
  );
}
