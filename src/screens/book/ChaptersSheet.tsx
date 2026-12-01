import { useRouter } from 'expo-router';
import { ScrollView } from 'react-native';

import { ChapterRow } from '@/components/audiobook/ChapterRow';
import { AppText } from '@/components/ui/AppText';
import { ListGroup, ListRow } from '@/components/ui/ListRow';
import { useBookPlayer } from '@/hooks/useBookPlayer';
import { useTheme } from '@/theme';
import type { Audiobook } from '@/types/audiobook';

type ChaptersSheetProps = {
  book: Audiobook;
  onClose: () => void;
};

/** The chapter list, shown in a bottom sheet. Picking a chapter plays it and closes the sheet. */
export function ChaptersSheet({ book, onClose }: ChaptersSheetProps) {
  const router = useRouter();
  const { spacing } = useTheme();
  const player = useBookPlayer(book);

  return (
    <>
      <AppText variant="title" accessibilityRole="header" style={{ paddingHorizontal: spacing.screen, paddingTop: spacing.md, paddingBottom: spacing.sm }}>
        Chapters
      </AppText>
      <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: spacing.screen, paddingBottom: spacing.xl }}>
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
        <ListGroup>
          <ListRow
            icon="list"
            title={book.chapters.length > 1 ? 'Edit chapters' : 'Add chapters from timestamps'}
            onPress={() => {
              onClose();
              router.push({ pathname: '/book/[id]/edit-chapters', params: { id: book.id } });
            }}
          />
        </ListGroup>
      </ScrollView>
    </>
  );
}
