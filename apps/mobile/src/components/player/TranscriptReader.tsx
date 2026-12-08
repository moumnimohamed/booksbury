import AlignLeft from 'lucide-react-native/icons/align-left';
import X from 'lucide-react-native/icons/x';
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text as PageText, TextInput, View, type LayoutChangeEvent, type TextStyle } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { toast } from 'sonner-native';

import { Dunkey } from '@/components/mascot/Dunkey';
import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { Glass } from '@/components/ui/Glass';
import { Tag } from '@/components/ui/Tag';
import { Text } from '@/components/ui/Text';
import { useAudience } from '@/hooks/useAudience';
import { useBookProgress } from '@/hooks/useLibrary';
import { useReaderStyle, type ReaderPage } from '@/hooks/useReaderStyle';
import { useTheme } from '@/hooks/useTheme';
import { playerService } from '@/services/audio/playerService';
import { useFlashcardStore } from '@/store/flashcardStore';
import { useAudioDownloadStore } from '@/store/audioDownloadStore';
import { usePlayerStore } from '@/store/playerStore';
import { useTranscriptStore } from '@/store/transcriptStore';
import { requireAccount } from '@/store/authStore';
import { radius, selectionColors, sizes, space } from '@/theme/tokens';
import type { Audiobook } from '@/types/audiobook';
import type { TranscriptSegment } from '@/types/youtube';
import { chunkSegments, findSegmentIndex } from '@/utils/captionParser';
import { findChapterIndex } from '@/utils/chapterParser';
import { blockText, chapterBounds, linesInSelection, segmentRange } from '@/utils/chapterText';
import { XP } from '@/utils/rewards';
import { cutRuns, markRanges, type TextRange } from '@/utils/textMarks';

/** Seconds of speech per block. Blocks are the unit of layout, re-rendering and text selection. */
const BLOCK_SEC = 45;
/** Space kept above the current block when the text follows the audio. */
const FOLLOW_OFFSET = 48;
/** Room under the last line for the selection bar that floats above the player. */
const FLOATING_ROOM = space[7] + space[5];
const MESSAGE_ICON = 32;
const PROGRESS_HEIGHT = 4;

const styles = StyleSheet.create({
  input: { padding: 0, margin: 0, borderWidth: 0 },
  floating: { position: 'absolute', left: space[4], right: space[4], alignItems: 'center', gap: space[2] },
  selectionBar: { flexDirection: 'row', alignItems: 'center', gap: space[2], padding: space[2] },
  messageAction: { marginTop: space[3] },
  making: { alignSelf: 'stretch', alignItems: 'center', gap: space[3] },
  progressTrack: { alignSelf: 'stretch', height: PROGRESS_HEIGHT, borderRadius: radius.pill, overflow: 'hidden' },
  progressRest: { opacity: 0.25 },
  progressFill: { height: '100%', borderRadius: radius.pill },
});

/**
 * The block being selected with the system text selection. `range` follows
 * the native selection. `kept` is the last selection that was not empty: the
 * phone clears the selection when focus moves to the Save button, just
 * before the tap arrives, so saving reads `kept`.
 */
type Selecting = { block: number; range: TextRange; kept: TextRange | null };

type BlockProps = {
  index: number;
  segments: TranscriptSegment[];
  first: number;
  last: number;
  /** Segment being spoken, or `-1` when it is not in this block. */
  active: number;
  /** Texts already saved as flashcards for this book, underlined where they occur. */
  savedPhrases: readonly string[];
  onPressSegment: (index: number) => void;
  onLongPressSegment: (index: number) => void;
  onBlockLayout: (index: number, y: number) => void;
  /** Font, size, spacing and the muted colour from the reader's text settings. */
  textStyle: TextStyle;
  page: ReaderPage;
};

/**
 * One block of text. The lines are nested spans of a single text view, so a
 * block costs one native view however many lines it holds. Memoised: only the
 * blocks whose spoken line changes re-render while the audio plays. The page
 * is muted, the line being spoken is in the page's text colour.
 */
const Block = memo(function Block({
  index,
  segments,
  first,
  last,
  active,
  savedPhrases,
  onPressSegment,
  onLongPressSegment,
  onBlockLayout,
  textStyle,
  page,
}: BlockProps) {
  // Saved passages are looked up in the whole block, not line by line: a
  // selection never leaves its block, so a card made here is found even when
  // it runs over several lines.
  const block = savedPhrases.length > 0 ? blockText(segments, first, last) : null;
  const marks = block ? markRanges(block.text, savedPhrases) : [];
  const savedStyle: TextStyle = { textDecorationLine: 'underline', textDecorationColor: page.savedUnderline };

  const lines = Array.from({ length: last - first + 1 }, (_, offset) => {
    const i = first + offset;
    const line = segments[i].text;
    // The space after a line belongs to it, so an underline can run on to the next line.
    const runs =
      block && marks.length > 0
        ? cutRuns(block.text, block.starts[offset], block.starts[offset] + line.length + 1, marks)
        : [{ text: `${line} `, isMarked: false }];
    return (
      <PageText
        key={i}
        suppressHighlighting
        onPress={() => onPressSegment(i)}
        onLongPress={() => onLongPressSegment(i)}
        style={i === active && { color: page.text }}>
        {runs.map((run, runIndex) =>
          run.isMarked ? (
            <PageText key={runIndex} style={savedStyle}>
              {run.text}
            </PageText>
          ) : (
            run.text
          ),
        )}
      </PageText>
    );
  });
  return (
    <PageText onLayout={(event: LayoutChangeEvent) => onBlockLayout(index, event.nativeEvent.layout.y)} style={textStyle}>
      {lines}
    </PageText>
  );
});

type SelectableBlockProps = {
  index: number;
  text: string;
  range: TextRange;
  onSelect: (range: TextRange) => void;
  onBlockLayout: (index: number, y: number) => void;
  textStyle: TextStyle;
  page: ReaderPage;
};

/**
 * The same block drawn as read-only system text, so the phone's own
 * selection works: highlight, drag handles and the Copy, Share and Look Up
 * menu. React Native's TextInput is the only view with that selection on
 * both iOS and Android. Edits are thrown away at once.
 */
const SelectableBlock = ({ index, text, range, onSelect, onBlockLayout, textStyle, page }: SelectableBlockProps) => {
  const { t } = useTranslation();
  // Remounting puts the text back if "Cut" or "Paste" changed it.
  const [textVersion, setTextVersion] = useState(0);
  const handleColor = page.isDark ? selectionColors.handleOnDark : selectionColors.handle;
  return (
    <View onLayout={(event: LayoutChangeEvent) => onBlockLayout(index, event.nativeEvent.layout.y)}>
      <TextInput
        key={textVersion}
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
        onChangeText={() => setTextVersion((value) => value + 1)}
        // iOS draws the handles and the highlight from this one colour. Android takes the highlight here and the handles below.
        selectionColor={Platform.OS === 'ios' ? handleColor : page.selection}
        selectionHandleColor={handleColor}
        textAlignVertical="top"
        accessibilityLabel={t('player.selectableText')}
        style={[textStyle, styles.input]}
      />
    </View>
  );
};

type ChapterPageProps = {
  book: Audiobook;
  segments: TranscriptSegment[];
  /** Indexes of the chapter's lines in `segments`. */
  first: number;
  last: number;
  bottomInset: number;
  /** A short status shown above the player, such as the speech-to-text progress. */
  statusNote: string | null;
};

/**
 * The text of one chapter. Mounted again for each chapter (it is keyed by the
 * chapter), so the scroll position, selection and follow mode start fresh.
 */
const ChapterPage = ({ book, segments, first, last, bottomInset, statusNote }: ChapterPageProps) => {
  const { t } = useTranslation();
  const { text: textStyle, page, margin } = useReaderStyle();
  const { isDark } = useTheme();
  const { isKids } = useAudience();
  const addFlashcard = useFlashcardStore((state) => state.add);
  const savedPhrases = useFlashcardStore(
    useShallow((state) =>
      state.cards
        .filter((card) => card.bookId === book.id)
        .map((card) => card.text.trim())
        .filter((phrase) => phrase.length > 0),
    ),
  );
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

  const [textSelection, setTextSelection] = useState<Selecting | null>(null);
  const [isFollowingAudio, setIsFollowingAudio] = useState(true);

  // A jump in the audio (scrubber, skip, chapter, tapped line) brings the text back to the voice.
  const [seenSeekCount, setSeenSeekCount] = useState(seekCount);
  if (seekCount !== seenSeekCount) {
    setSeenSeekCount(seekCount);
    setIsFollowingAudio(true);
  }

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const blockY = useRef<number[]>([]);
  const followedBlock = useRef(-1);
  const scrolledForSeek = useRef(seekCount);
  /** Block to scroll to as soon as it has been laid out. */
  const pendingBlock = useRef(-1);
  // Read by the stable press handlers below, so the blocks keep their memoisation.
  const selectingRef = useRef(textSelection);
  useEffect(() => {
    selectingRef.current = textSelection;
  }, [textSelection]);

  const activeBlock = activeIndex < 0 ? -1 : blocks.findIndex((block) => block.last >= activeIndex);

  const scrollToBlock = useCallback((block: number, animated: boolean): boolean => {
    const y = blockY.current[block];
    if (y === undefined) return false;
    scrollRef.current?.scrollTo({ y: Math.max(0, y - FOLLOW_OFFSET), animated });
    return true;
  }, []);

  useEffect(() => {
    if (!isFollowingAudio || textSelection || activeBlock < 0) return;
    const jumped = scrolledForSeek.current !== seekCount;
    if (!jumped && followedBlock.current === activeBlock) return;
    followedBlock.current = activeBlock;
    scrolledForSeek.current = seekCount;
    // On a new page the blocks are not measured yet: scroll once they are.
    if (!scrollToBlock(activeBlock, true)) pendingBlock.current = activeBlock;
  }, [activeBlock, isFollowingAudio, textSelection, seekCount, scrollToBlock]);

  // New font or size: the blocks move, so scroll back to the spoken line once they are laid out again.
  useEffect(() => {
    if (activeBlock >= 0) pendingBlock.current = activeBlock;
    // Only the text style triggers this, not playback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [textStyle]);

  const handlePressSegment = useCallback(
    (index: number) => {
      // A tap elsewhere while selecting only ends the selection.
      if (selectingRef.current) {
        setTextSelection(null);
        return;
      }
      const segment = segments[index];
      if (segment) void playerService.open(book.id, { positionSec: segment.startSec });
    },
    [segments, book.id],
  );

  /** Long-press: switch that block to system selection, with the pressed line already selected. */
  const handleLongPressSegment = useCallback(
    (index: number) => {
      const block = blocks.findIndex((candidate) => candidate.last >= index);
      if (block < 0) return;
      const { starts } = blockText(segments, blocks[block].first, blocks[block].last);
      const start = starts[index - blocks[block].first];
      const range = { start, end: start + segments[index].text.length };
      requireAccount(t('player.signInToCatchWords'), () => {
        // Kids mode: the voice waits while a word is being picked (DESIGN.md, the mascot dial).
        if (isKids) playerService.pause();
        setTextSelection({ block, range, kept: range });
      });
    },
    [blocks, segments, isKids, t],
  );

  const handleBlockLayout = useCallback(
    (index: number, y: number) => {
      blockY.current[index] = y;
      if (pendingBlock.current === index) {
        pendingBlock.current = -1;
        scrollToBlock(index, false);
      }
    },
    [scrollToBlock],
  );

  const selectedBlock = textSelection ? blocks[textSelection.block] : undefined;
  const selectedText = useMemo(() => (selectedBlock ? blockText(segments, selectedBlock.first, selectedBlock.last) : null), [segments, selectedBlock]);
  // The live selection, or the last non-empty one when the selection was lost on blur.
  const liveRange = textSelection && textSelection.range.start !== textSelection.range.end ? textSelection.range : null;
  const saveRange = liveRange ?? textSelection?.kept ?? null;
  const picked = saveRange && selectedBlock && selectedText ? linesInSelection(selectedText.starts, selectedBlock.first, saveRange) : null;

  /** Saves exactly the selected words, timed from the lines they come from. */
  const handleSaveFlashcard = (): void => {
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
    setTextSelection(null);
    // The store awards the XP. The cards chip of the player leads to the saved cards.
    toast.success(t('player.savedToFlashcards'), { description: t('player.xpGained', { amount: XP.cardCreated }) });
  };

  const handleFollowAudio = (): void => {
    followedBlock.current = -1;
    setIsFollowingAudio(true);
  };

  return (
    <Box flex>
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        onScrollBeginDrag={() => setIsFollowingAudio(false)}
        contentContainerStyle={{ paddingHorizontal: margin, paddingBottom: bottomInset + FLOATING_ROOM, gap: space[4] }}>
        {blocks.map((block, index) =>
          textSelection?.block === index && selectedText ? (
            <SelectableBlock
              key={`select-${block.first}`}
              index={index}
              text={selectedText.text}
              range={textSelection.range}
              onSelect={(range) => setTextSelection((current) => ({ block: index, range, kept: range.start === range.end ? (current?.kept ?? null) : range }))}
              onBlockLayout={handleBlockLayout}
              textStyle={textStyle}
              page={page}
            />
          ) : (
            <Block
              key={block.first}
              index={index}
              segments={segments}
              first={block.first}
              last={block.last}
              active={index === activeBlock ? activeIndex : -1}
              savedPhrases={savedPhrases}
              onPressSegment={handlePressSegment}
              onLongPressSegment={handleLongPressSegment}
              onBlockLayout={handleBlockLayout}
              textStyle={textStyle}
              page={page}
            />
          ),
        )}
      </ScrollView>

      {/* Above the player and not over the selected words: the native selection does not report where it is. */}
      <View pointerEvents="box-none" style={[styles.floating, { bottom: bottomInset + space[2] }]}>
        {!textSelection && !!statusNote && (
          <View>
            <Tag tone="glass" label={statusNote} />
          </View>
        )}
        {!!textSelection && (
          <Glass radius="lg" strong={page.isDark !== isDark} contentStyle={styles.selectionBar}>
            <Button variant="primary" label={t('player.addToFlashcards')} disabled={!picked} onPress={handleSaveFlashcard} />
            <Button variant="neutral" label={t('common.done')} onPress={() => setTextSelection(null)} />
          </Glass>
        )}
        {!textSelection && !isFollowingAudio && activeBlock >= 0 && (
          <Button variant="glass" size="sm" label={t('player.followAudio')} onPress={handleFollowAudio} />
        )}
      </View>
    </Box>
  );
};

type PageMessageProps = {
  page: ReaderPage;
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void };
  isFailed?: boolean;
  bottomInset: number;
};

/** A centred message on the reading page, written in the page's own colours. */
const PageMessage = ({ page, title, body, action, isFailed = false, bottomInset }: PageMessageProps) => {
  const { isDark } = useTheme();
  const { isKids } = useAudience();
  const Glyph = isFailed ? X : AlignLeft;
  return (
    <Box flex center gap={2} px={6} style={{ paddingBottom: bottomInset }}>
      {isKids && !isFailed ? <Dunkey mood="neutral" /> : <Glyph size={MESSAGE_ICON} color={page.text} strokeWidth={sizes.iconStroke} />}
      <Text variant="headline" align="center" style={{ color: page.text }}>
        {title}
      </Text>
      {!!body && (
        <Text align="center" style={{ color: page.muted }}>
          {body}
        </Text>
      )}
      {!!action && (
        <View style={styles.messageAction}>
          {/* Buttons follow the app theme. On a page of the other tone an ink button loses its shape, the neutral one keeps it. */}
          <Button variant={page.isDark === isDark ? 'ink' : 'neutral'} label={action.label} onPress={action.onPress} />
        </View>
      )}
    </Box>
  );
};

type PageWorkingProps = {
  page: ReaderPage;
  /** Speech-to-text is running: it has a progress and can be stopped. */
  isMaking: boolean;
  /** Between 0 and 1. */
  progress: number;
  onStop: () => void;
  bottomInset: number;
};

/** Shown while the text is being fetched from captions or made from the audio. */
const PageWorking = ({ page, isMaking, progress, onStop, bottomInset }: PageWorkingProps) => {
  const { t } = useTranslation();
  const { isDark } = useTheme();
  const percent = Math.round(progress * 100);
  return (
    <Box flex center gap={3} px={6} style={{ paddingBottom: bottomInset }}>
      {!isMaking && <ActivityIndicator color={page.text} />}
      <Text variant="headline" align="center" style={{ color: page.text }}>
        {isMaking ? t('player.makingText') : t('player.gettingText')}
      </Text>
      <Text align="center" style={{ color: page.muted }}>
        {isMaking ? t('player.listeningOnPhone', { percent }) : t('player.readingCaptions')}
      </Text>
      {isMaking && (
        <View style={styles.making}>
          {/* Drawn in the page's colours: the theme's progress bar would be inverted on a page of the other tone. */}
          <View
            accessibilityRole="progressbar"
            accessibilityLabel={t('player.makingText')}
            accessibilityValue={{ min: 0, max: 100, now: percent }}
            style={styles.progressTrack}>
            <View style={[StyleSheet.absoluteFill, styles.progressRest, { backgroundColor: page.muted }]} />
            <View style={[styles.progressFill, { width: `${percent}%`, backgroundColor: page.text }]} />
          </View>
          <Button variant={page.isDark === isDark ? 'ghost' : 'neutral'} label={t('player.stop')} onPress={onStop} />
        </View>
      )}
    </Box>
  );
};

type TranscriptReaderProps = {
  book: Audiobook;
  /** Height at the bottom covered by the floating audio player: the text scrolls clear of it. */
  bottomInset?: number;
};

/**
 * The text of the chapter being played, as one flowing page. The page is
 * muted and the line being spoken is in full ink, kept in view. When the
 * chapter changes (it plays on, or one is picked in the chapter list), the
 * page changes with it. Tap a line to jump to it. Long-press a line to select
 * text with the phone's own selection, then copy it or add it to the
 * flashcards. Words already saved are underlined.
 */
export const TranscriptReader = ({ book, bottomInset = 0 }: TranscriptReaderProps) => {
  const { t } = useTranslation();
  const { page } = useReaderStyle();
  const transcript = useTranscriptStore((state) => state.transcripts[book.id]);
  const isPending = useTranscriptStore((state) => !!state.pendingBooks[book.id]);
  const progress = useTranscriptStore((state) => state.transcribeProgress[book.id]);
  const transcriptError = useTranscriptStore((state) => state.transcriptErrors[book.id]);
  const load = useTranscriptStore((state) => state.load);
  const getText = useTranscriptStore((state) => state.getText);
  const cancel = useTranscriptStore((state) => state.cancel);
  const savedPosition = useBookProgress(book.id)?.positionSec ?? 0;
  const liveChapter = usePlayerStore((state) => (state.bookId === book.id ? state.chapterIndex : null));
  const liveDuration = usePlayerStore((state) => (state.bookId === book.id ? state.durationSec : 0));
  const isDownloadingAudio = useAudioDownloadStore((state) => !!state.activeDownloads[book.id]);

  useEffect(() => {
    void load(book.id);
  }, [book.id, load]);

  const segments = useMemo(() => transcript?.segments ?? [], [transcript]);
  const chapterIndex = liveChapter ?? findChapterIndex(book.chapters, savedPosition);
  const totalSec = liveDuration > 0 ? liveDuration : book.durationSec;
  const range = useMemo(() => segmentRange(segments, chapterBounds(book.chapters, chapterIndex, totalSec)), [segments, book.chapters, chapterIndex, totalSec]);

  const isMaking = isPending && progress !== undefined;
  const working = <PageWorking page={page} isMaking={isMaking} progress={progress ?? 0} onStop={() => cancel(book.id)} bottomInset={bottomInset} />;

  if (!transcript || segments.length === 0) {
    if (isPending) return working;
    // One choice at a time: the player offers to download the audio first, the text comes after.
    if (!book.audioSource && !isDownloadingAudio && !transcriptError) {
      return <PageMessage page={page} title={t('player.readAlongTitle')} body={t('player.readAlongAfterAudio')} bottomInset={bottomInset} />;
    }
    return (
      <PageMessage
        page={page}
        title={transcriptError ? t('player.noTextYet') : t('player.readAlongTitle')}
        body={transcriptError ?? t('player.readAlongBody')}
        action={{ label: transcriptError ? t('common.tryAgain') : t('player.getText'), onPress: () => void getText(book.id) }}
        isFailed={!!transcriptError}
        bottomInset={bottomInset}
      />
    );
  }

  if (!range) {
    // Speech-to-text works around the listener first, so this chapter comes soon.
    if (isMaking) return working;
    const isUnfinished = transcript.source === 'whisper';
    return (
      <PageMessage
        page={page}
        title={t('player.noTextInChapter')}
        body={isUnfinished ? transcriptError : undefined}
        action={isUnfinished ? { label: t('player.makeText'), onPress: () => void getText(book.id) } : undefined}
        bottomInset={bottomInset}
      />
    );
  }

  return (
    <ChapterPage
      key={chapterIndex}
      book={book}
      segments={segments}
      first={range.first}
      last={range.last}
      bottomInset={bottomInset}
      statusNote={isMaking ? t('player.makingRestOfText', { percent: Math.round((progress ?? 0) * 100) }) : null}
    />
  );
};
