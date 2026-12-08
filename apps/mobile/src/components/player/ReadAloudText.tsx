import { memo, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text as PageText, View, type LayoutChangeEvent, type TextStyle } from 'react-native';

import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { useReaderStyle } from '@/hooks/useReaderStyle';
import { ARABIC_LINE_RATIO, fonts, space } from '@/theme/tokens';
import type { ReadingText, Sentence } from '@/utils/readingText';

/** Space kept above the sentence being read when the text follows the voice. */
const FOLLOW_OFFSET = 48;
/** Room under the last line for the "Follow the voice" button that floats above the controls. */
const FLOATING_ROOM = space[7] + space[5];
/** Lines kept free above the controls before the text scrolls to the next sentence. */
const BOTTOM_LINES = 2;

const styles = StyleSheet.create({
  floating: { position: 'absolute', left: space[4], right: space[4], alignItems: 'center' },
});

type ParagraphProps = {
  index: number;
  sentences: Sentence[];
  first: number;
  last: number;
  /** Sentence being read, or `-1` when it is not in this paragraph. */
  active: number;
  activeColor: string;
  textStyle: TextStyle;
  onPressSentence: (index: number) => void;
  onParagraphLayout: (index: number, y: number, height: number) => void;
};

/**
 * One paragraph, its sentences nested in a single text view. Memoised: only
 * the paragraphs whose sentence being read changes render again.
 */
const Paragraph = memo(function Paragraph({ index, sentences, first, last, active, activeColor, textStyle, onPressSentence, onParagraphLayout }: ParagraphProps) {
  return (
    <PageText
      onLayout={(event: LayoutChangeEvent) => onParagraphLayout(index, event.nativeEvent.layout.y, event.nativeEvent.layout.height)}
      style={textStyle}>
      {Array.from({ length: last - first + 1 }, (_, offset) => {
        const sentenceIndex = first + offset;
        const sentence = sentences[sentenceIndex].text;
        return (
          <PageText
            key={sentenceIndex}
            suppressHighlighting
            onPress={() => onPressSentence(sentenceIndex)}
            style={sentenceIndex === active && { color: activeColor }}>
            {offset > 0 ? ` ${sentence}` : sentence}
          </PageText>
        );
      })}
    </PageText>
  );
});

type ReadAloudTextProps = {
  reading: ReadingText;
  /** Sentence being read in this chapter, or `-1`. */
  activeSentence: number;
  /** Goes up on every jump: the text scrolls back to the voice, even after a manual scroll. */
  jumpCount: number;
  /** Arabic text: right to left, in the Arabic face. */
  isRtl: boolean;
  /** Height covered at the bottom by the floating controls. */
  bottomInset: number;
  onPressSentence: (index: number) => void;
};

/**
 * The text of the chapter read aloud, with the reader's text settings. The
 * page is muted and the sentence being read is in the page's text colour,
 * kept in view while the voice reads. Scrolling by hand stops following it
 * until "Follow the voice" or a jump. Tap a sentence to read from there.
 * Mount it again for each chapter (key it by chapter).
 */
export const ReadAloudText = ({ reading, activeSentence, jumpCount, isRtl, bottomInset, onPressSentence }: ReadAloudTextProps) => {
  const { t } = useTranslation();
  const { prefs, text: readerText, page, margin } = useReaderStyle();
  const [isFollowingVoice, setIsFollowingVoice] = useState(true);

  // A jump (tapped sentence, previous or next, chapter) brings the text back to the voice. Adjusted during render, as React recommends.
  const [seenJumpCount, setSeenJumpCount] = useState(jumpCount);
  if (jumpCount !== seenJumpCount) {
    setSeenJumpCount(jumpCount);
    setIsFollowingVoice(true);
  }

  const textStyle = useMemo((): TextStyle => {
    if (!isRtl) return { ...readerText, writingDirection: 'ltr' };
    // The reader's serif and legible faces have no Arabic letters: Arabic keeps Baloo Bhaijaan 2 and its taller line.
    return {
      ...readerText,
      fontFamily: fonts.arabicMedium,
      lineHeight: Math.max(readerText.lineHeight ?? 0, Math.ceil(prefs.fontSize * ARABIC_LINE_RATIO)),
      writingDirection: 'rtl',
      textAlign: prefs.align === 'justify' ? 'justify' : 'right',
    };
  }, [readerText, prefs, isRtl]);
  const lineHeight = textStyle.lineHeight ?? prefs.fontSize;

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const paragraphFrames = useRef<{ y: number; height: number }[]>([]);
  const scrollY = useRef(0);
  const viewportHeight = useRef(0);
  const scrolledJumpCount = useRef<number | null>(null);
  /** Sentence to scroll to as soon as its paragraph has been laid out. */
  const pendingSentence = useRef(-1);

  /**
   * Where a sentence starts in the scroll content. Nested texts do not report
   * their position, so it is estimated inside its paragraph from the share
   * of characters before it.
   */
  const sentenceTop = useCallback(
    (index: number): number | null => {
      const sentence = reading.sentences[index];
      const frame = sentence ? paragraphFrames.current[sentence.paragraph] : undefined;
      if (!sentence || !frame) return null;
      const { first, last } = reading.paragraphs[sentence.paragraph];
      let before = 0;
      let total = 0;
      for (let other = first; other <= last; other += 1) {
        const length = reading.sentences[other].text.length + 1;
        if (other < index) before += length;
        total += length;
      }
      return frame.y + (total > 0 ? (frame.height * before) / total : 0);
    },
    [reading],
  );

  const scrollToSentence = useCallback(
    (index: number, animated: boolean): boolean => {
      const top = sentenceTop(index);
      if (top === null) return false;
      scrollRef.current?.scrollTo({ y: Math.max(0, top - FOLLOW_OFFSET), animated });
      return true;
    },
    [sentenceTop],
  );

  const isSentenceInView = useCallback(
    (index: number): boolean => {
      const top = sentenceTop(index);
      if (top === null || viewportHeight.current === 0) return false;
      const bottom = scrollY.current + viewportHeight.current - bottomInset - lineHeight * BOTTOM_LINES;
      return top >= scrollY.current && top <= bottom;
    },
    [sentenceTop, bottomInset, lineHeight],
  );

  useEffect(() => {
    if (!isFollowingVoice || activeSentence < 0) return;
    const isJump = scrolledJumpCount.current !== jumpCount;
    if (!isJump && isSentenceInView(activeSentence)) return;
    scrolledJumpCount.current = jumpCount;
    // On a new page the paragraphs are not measured yet: scroll once they are.
    if (!scrollToSentence(activeSentence, true)) pendingSentence.current = activeSentence;
  }, [activeSentence, jumpCount, isFollowingVoice, isSentenceInView, scrollToSentence]);

  // New font or size: the paragraphs move, so scroll back to the sentence once they are laid out again.
  useEffect(() => {
    if (activeSentence >= 0) pendingSentence.current = activeSentence;
    // Only the text style triggers this, not reading.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [textStyle]);

  const handleParagraphLayout = useCallback(
    (index: number, y: number, height: number) => {
      paragraphFrames.current[index] = { y, height };
      const pending = pendingSentence.current;
      if (pending >= 0 && reading.sentences[pending]?.paragraph === index) {
        pendingSentence.current = -1;
        scrollToSentence(pending, false);
      }
    },
    [reading, scrollToSentence],
  );

  const handleFollowVoice = (): void => {
    scrolledJumpCount.current = null;
    setIsFollowingVoice(true);
  };

  return (
    <Box flex>
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={100}
        onLayout={(event: LayoutChangeEvent) => {
          viewportHeight.current = event.nativeEvent.layout.height;
        }}
        onScroll={(event) => {
          scrollY.current = event.nativeEvent.contentOffset.y;
        }}
        onScrollBeginDrag={() => setIsFollowingVoice(false)}
        contentContainerStyle={{ paddingHorizontal: margin, paddingBottom: bottomInset + FLOATING_ROOM, gap: space[4] }}>
        {reading.paragraphs.map((paragraph, index) => (
          <Paragraph
            key={paragraph.first}
            index={index}
            sentences={reading.sentences}
            first={paragraph.first}
            last={paragraph.last}
            active={activeSentence >= paragraph.first && activeSentence <= paragraph.last ? activeSentence : -1}
            activeColor={page.text}
            textStyle={textStyle}
            onPressSentence={onPressSentence}
            onParagraphLayout={handleParagraphLayout}
          />
        ))}
      </ScrollView>

      {!isFollowingVoice && activeSentence >= 0 && (
        <View pointerEvents="box-none" style={[styles.floating, { bottom: bottomInset + space[2] }]}>
          <Button variant="glass" size="sm" label={t('readAloud.followVoice')} onPress={handleFollowVoice} />
        </View>
      )}
    </Box>
  );
};
