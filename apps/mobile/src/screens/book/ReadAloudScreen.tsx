import { useLocalSearchParams } from 'expo-router';
import BookOpen from 'lucide-react-native/icons/book-open';
import Download from 'lucide-react-native/icons/download';
import Info from 'lucide-react-native/icons/info';
import List from 'lucide-react-native/icons/list';
import Type from 'lucide-react-native/icons/type';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChapterRow } from '@/components/audiobook/ChapterRow';
import { ReadAloudControls } from '@/components/player/ReadAloudControls';
import { ReadAloudText } from '@/components/player/ReadAloudText';
import { RedFilter } from '@/components/player/RedFilter';
import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader, type HeaderAction } from '@/components/ui/ScreenHeader';
import { Sheet } from '@/components/ui/Sheet';
import { SheetScrollView } from '@/components/ui/SheetScrollView';
import { Text } from '@/components/ui/Text';
import { VOICE_MODELS } from '@/constants/readAloudVoices';
import { useChapterReading } from '@/hooks/useChapterReading';
import { useReaderStyle } from '@/hooks/useReaderStyle';
import { useReadingPosition, useTextBook } from '@/hooks/useTextBooks';
import { useTheme } from '@/hooks/useTheme';
import { readAloudService } from '@/services/speech/readAloudService';
import { isTtsAvailable, ttsEngine } from '@/services/speech/ttsEngine';
import { useReadAloudStore } from '@/store/readAloudStore';
import { space } from '@/theme/tokens';
import type { TextBook } from '@/types/textBook';
import { isRtlLanguage, type AppLanguage } from '@/utils/appLanguage';
import { textChapterTitle } from '@/utils/textBookFormat';

import { ReaderMenuSheet } from './ReaderMenuSheet';

const EMPTY_ICON_SIZE = 64;

const styles = StyleSheet.create({
  page: { flex: 1 },
  controls: { position: 'absolute', left: space[4], right: space[4] },
  emptyIcon: { width: EMPTY_ICON_SIZE, height: EMPTY_ICON_SIZE, marginBottom: space[1] },
  sheetTitle: { paddingHorizontal: space[4], paddingTop: space[2], paddingBottom: space[2] },
  // The sheet is as tall as its content, up to its own limit: the list shrinks and scrolls inside it.
  sheetList: { flexGrow: 0 },
  sheetListContent: { paddingHorizontal: space[4], paddingBottom: space[5] },
});

type SheetKind = 'chapters' | 'text';

type ChapterListProps = {
  book: TextBook;
  chapterIndex: number;
  isPlaying: boolean;
  onPick: (index: number) => void;
};

/** The chapters of the text, the open one marked. */
const ChapterList = ({ book, chapterIndex, isPlaying, onPick }: ChapterListProps) => {
  const { t } = useTranslation();
  return (
    <>
      <Text variant="title" accessibilityRole="header" style={styles.sheetTitle}>
        {t('book.chaptersTitle')}
      </Text>
      <SheetScrollView style={styles.sheetList} contentContainerStyle={styles.sheetListContent}>
        {book.chapters.map((chapter) => (
          <ChapterRow
            key={chapter.id}
            chapter={{ index: chapter.index, title: textChapterTitle(chapter, t) }}
            active={chapter.index === chapterIndex}
            playing={isPlaying}
            onPress={() => onPick(chapter.index)}
          />
        ))}
      </SheetScrollView>
    </>
  );
};

/** A text book read aloud, pushed from the library or opened after adding it. */
export const ReadAloudScreen = () => {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const book = useTextBook(id);

  if (!book) {
    return (
      <Screen header={<ScreenHeader leading="back" />}>
        <Box flex center gap={2} px={6}>
          <Box center bg="surface100" radius="pill" style={styles.emptyIcon}>
            <Icon as={BookOpen} size={28} />
          </Box>
          <Text variant="headline" align="center">
            {t('book.notFoundTitle')}
          </Text>
          <Text color="inkMuted" align="center">
            {t('book.notFoundBody')}
          </Text>
        </Box>
      </Screen>
    );
  }

  return <ReadAloudView book={book} />;
};

/**
 * The text of the open chapter with the sentence being read highlighted, the
 * voice notices (download, errors) above it and the glass controls floating
 * at the bottom. Reading goes on after leaving the screen, with lock-screen
 * controls.
 */
const ReadAloudView = ({ book }: { book: TextBook }) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { isDark } = useTheme();
  const { page } = useReaderStyle();
  const savedPosition = useReadingPosition(book.id);
  const isBookOpen = useReadAloudStore((state) => state.bookId === book.id);
  const liveChapter = useReadAloudStore((state) => (state.bookId === book.id ? state.chapterIndex : null));
  const activeSentence = useReadAloudStore((state) => (state.bookId === book.id ? state.sentenceIndex : -1));
  const sentenceCount = useReadAloudStore((state) => (state.bookId === book.id ? state.sentenceCount : 0));
  const isPlaying = useReadAloudStore((state) => state.bookId === book.id && state.isPlaying);
  const isPreparing = useReadAloudStore((state) => state.bookId === book.id && state.isPreparing);
  const voiceDownload = useReadAloudStore((state) => (state.bookId === book.id ? state.voiceDownload : null));
  const readError = useReadAloudStore((state) => (state.bookId === book.id ? state.readError : null));
  const jumpCount = useReadAloudStore((state) => state.jumpCount);
  const [sheetKind, setSheetKind] = useState<SheetKind | null>(null);
  const [controlsHeight, setControlsHeight] = useState(0);
  const [voiceCheck, setVoiceCheck] = useState<{ language: AppLanguage; isDownloaded: boolean } | null>(null);

  useEffect(() => {
    void readAloudService.open(book.id);
  }, [book.id]);

  const isVoiceDownloading = voiceDownload !== null;
  // Checked again when a download ends, so the notice goes away once the voice is there.
  useEffect(() => {
    if (!isTtsAvailable || isVoiceDownloading) return;
    let isActive = true;
    ttsEngine
      .isVoiceDownloaded(book.language)
      .then((isDownloaded) => {
        if (isActive) setVoiceCheck({ language: book.language, isDownloaded });
      })
      .catch(() => undefined);
    return () => {
      isActive = false;
    };
  }, [book.language, isVoiceDownloading]);

  const resumeChapter = savedPosition && !savedPosition.isFinished ? savedPosition.chapterIndex : 0;
  const chapterIndex = liveChapter ?? Math.min(resumeChapter, Math.max(0, book.chapters.length - 1));
  const chapter = book.chapters[chapterIndex];
  const reading = useChapterReading(book.id, chapterIndex);
  const hasChapters = book.chapters.length > 1;
  const isVoiceMissing = voiceCheck?.language === book.language && !voiceCheck.isDownloaded;

  const handlePlay = (): void => {
    if (isBookOpen) readAloudService.play();
    else void readAloudService.open(book.id, { autoplay: true });
  };

  const handleTogglePlay = (): void => {
    if (isBookOpen) readAloudService.toggle();
    else void readAloudService.open(book.id, { autoplay: true });
  };

  const handlePressSentence = useCallback(
    (index: number) => {
      void readAloudService.jumpTo(chapterIndex, index).then(() => {
        if (isTtsAvailable) readAloudService.play();
      });
    },
    [chapterIndex],
  );

  const handlePickChapter = (index: number): void => {
    setSheetKind(null);
    if (isBookOpen) void readAloudService.playChapter(index);
    else void readAloudService.open(book.id, { chapterIndex: index });
  };

  const headerActions: HeaderAction[] = [{ icon: Type, sf: 'textformat.size', label: t('book.textSettings'), onPress: () => setSheetKind('text') }];
  if (hasChapters) headerActions.unshift({ icon: List, sf: 'list.bullet', label: t('book.chaptersTitle'), onPress: () => setSheetKind('chapters') });

  const subtitle = hasChapters && chapter ? textChapterTitle(chapter, t) : book.author;
  const controlsBottom = Math.max(insets.bottom, space[4]);
  const bottomInset = controlsHeight + controlsBottom;
  const downloadPercent = Math.round((voiceDownload?.ratio ?? 0) * 100);

  const pageContent = () => {
    if (!reading) {
      return (
        <Box flex center style={{ paddingBottom: bottomInset }}>
          <ActivityIndicator color={page.text} />
        </Box>
      );
    }
    if (reading.sentences.length === 0) {
      return (
        <Box flex center px={6} style={{ paddingBottom: bottomInset }}>
          <Text align="center" style={{ color: page.muted }}>
            {t('readAloud.emptyChapter')}
          </Text>
        </Box>
      );
    }
    return (
      <ReadAloudText
        key={`${book.id}:${chapterIndex}`}
        reading={reading}
        activeSentence={activeSentence}
        jumpCount={jumpCount}
        isRtl={isRtlLanguage(book.language)}
        bottomInset={bottomInset}
        onPressSentence={handlePressSentence}
      />
    );
  };

  return (
    // The page keeps its own colours whatever the app theme, so the header follows the page.
    <Screen
      safeBottom={false}
      backgroundColor={page.background}
      header={
        <ScreenHeader
          title={hasChapters ? t('book.chapterOf', { current: chapterIndex + 1, total: book.chapters.length }) : book.title}
          leading="back"
          tint={{ background: page.background, text: page.text }}
          actions={headerActions}
        />
      }>
      <Box gap={1} px={4} pt={1} pb={3}>
        <Text variant="headline" numberOfLines={1} style={{ color: page.text }}>
          {book.title}
        </Text>
        {!!subtitle && (
          <Text numberOfLines={1} style={{ color: page.muted }}>
            {subtitle}
          </Text>
        )}
      </Box>

      <Box gap={2} px={4}>
        {!isTtsAvailable && (
          <Box row align="center" gap={3} p={3} bg="surface100" radius="md">
            <Icon as={Info} size={20} color="inkMuted" />
            <Text variant="caption" color="inkMuted" flex>
              {t('errors.readAloudNeedsBuild')}
            </Text>
          </Box>
        )}
        {!!voiceDownload && (
          <Card gap={2} p={3}>
            <Text variant="label">
              {voiceDownload.phase === 'downloading'
                ? t('readAloud.downloadingVoice', { percent: downloadPercent })
                : t('readAloud.preparingVoice', { percent: downloadPercent })}
            </Text>
            <ProgressBar value={voiceDownload.ratio} accessibilityLabel={t('readAloud.voiceDownload')} />
          </Card>
        )}
        {isTtsAvailable && isVoiceMissing && !voiceDownload && !isPlaying && (
          <Card gap={3}>
            <Text variant="headline">{t('readAloud.voiceTitle')}</Text>
            <Text color="inkMuted">{t('readAloud.voiceBody', { size: VOICE_MODELS[book.language].sizeMb })}</Text>
            {/* Ink, so the play button stays the one yellow of the screen. */}
            <Button variant="ink" icon={Download} full label={t('readAloud.downloadVoice')} onPress={handlePlay} />
          </Card>
        )}
        {!!readError && (
          <Box row align="center" gap={3} p={3} bg="surface100" radius="md">
            <Text variant="caption" color="danger" flex>
              {readError}
            </Text>
            <Button variant="neutral" size="sm" label={t('common.tryAgain')} onPress={handlePlay} />
          </Box>
        )}
      </Box>

      <View style={styles.page}>{pageContent()}</View>

      <View style={[styles.controls, { bottom: controlsBottom }]} onLayout={(event: LayoutChangeEvent) => setControlsHeight(event.nativeEvent.layout.height)}>
        <ReadAloudControls
          language={book.language}
          isPlaying={isPlaying}
          isPreparing={isPreparing}
          isPlayDisabled={!isTtsAvailable}
          sentenceIndex={Math.max(0, activeSentence)}
          sentenceCount={sentenceCount}
          onTogglePlay={handleTogglePlay}
          strong={page.isDark !== isDark}
        />
      </View>
      <RedFilter />

      <Sheet isOpen={sheetKind !== null} onClose={() => setSheetKind(null)} isDimmed={sheetKind !== 'text'}>
        {sheetKind === 'chapters' && <ChapterList book={book} chapterIndex={chapterIndex} isPlaying={isPlaying} onPick={handlePickChapter} />}
        {/* The text settings keep the page visible, so changes can be seen as they are made. */}
        {sheetKind === 'text' && <ReaderMenuSheet />}
      </Sheet>
    </Screen>
  );
};
