import { useRouter } from 'expo-router';
import List from 'lucide-react-native/icons/list';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ChapterRow } from '@/components/audiobook/ChapterRow';
import { OptionRows } from '@/components/audiobook/OptionRows';
import { SheetScrollView } from '@/components/ui/SheetScrollView';
import { Text } from '@/components/ui/Text';
import { useBookPlayer } from '@/hooks/useBookPlayer';
import { space } from '@/theme/tokens';
import type { Audiobook } from '@/types/audiobook';

const styles = StyleSheet.create({
  title: { paddingHorizontal: space[4], paddingTop: space[2], paddingBottom: space[2] },
  // The sheet is as tall as its content, up to its own limit: the list shrinks and scrolls inside it.
  list: { flexGrow: 0 },
  listContent: { paddingHorizontal: space[4], paddingBottom: space[5] },
  edit: { marginTop: space[3] },
});

type ChaptersSheetProps = {
  book: Audiobook;
  onClose: () => void;
};

/** The chapter list, shown in the book sheet. Picking a chapter plays it and closes the sheet. */
export const ChaptersSheet = ({ book, onClose }: ChaptersSheetProps) => {
  const { t } = useTranslation();
  const router = useRouter();
  const player = useBookPlayer(book);

  const handleEditChapters = (): void => {
    onClose();
    router.push({ pathname: '/book/[id]/edit-chapters', params: { id: book.id } });
  };

  return (
    <>
      <Text variant="title" accessibilityRole="header" style={styles.title}>
        {t('book.chaptersTitle')}
      </Text>
      <SheetScrollView style={styles.list} contentContainerStyle={styles.listContent}>
        {book.chapters.map((chapter) => (
          <ChapterRow
            key={chapter.id}
            chapter={chapter}
            active={chapter.index === player.chapterIndex}
            playing={player.isPlaying}
            disabled={!player.hasAudio}
            onPress={() => {
              void player.playChapter(chapter.index);
              onClose();
            }}
          />
        ))}
        {/* A book without timestamps is one long chapter. Chapters can be added from its description. */}
        <View style={styles.edit}>
          <OptionRows
            items={[
              {
                icon: List,
                title: book.chapters.length > 1 ? t('book.editChapters') : t('book.addChaptersFromTimestamps'),
                hasChevron: true,
                onPress: handleEditChapters,
              },
            ]}
          />
        </View>
      </SheetScrollView>
    </>
  );
};
