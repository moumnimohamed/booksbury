import { useState } from 'react';
import { View } from 'react-native';

import { ChapterRow } from '@/components/audiobook/ChapterRow';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { useLibraryStore } from '@/store/libraryStore';
import { usePlayerStore } from '@/store/playerStore';
import { useTheme } from '@/theme';
import type { Audiobook, Chapter } from '@/types/audiobook';
import { parseChapters } from '@/utils/chapterParser';

type BookChaptersTabProps = {
  book: Audiobook;
  onPlayChapter: (chapter: Chapter) => void;
};

/** Chapter list, plus a way to rebuild it from a pasted description. */
export function BookChaptersTab({ book, onPlayChapter }: BookChaptersTabProps) {
  const { spacing } = useTheme();
  const setChapters = useLibraryStore((state) => state.setChapters);
  const isCurrent = usePlayerStore((state) => state.bookId === book.id);
  const activeIndex = usePlayerStore((state) => state.chapterIndex);
  const isPlaying = usePlayerStore((state) => state.isPlaying);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(book.description);
  const [notice, setNotice] = useState<string | null>(null);

  const detect = async (): Promise<void> => {
    const chapters = parseChapters(text, book.durationSec);
    await setChapters(book.id, text, chapters);
    setNotice(
      chapters.length > 1
        ? `${chapters.length} chapters found.`
        : 'No timestamps found. The book stays as a single chapter.',
    );
    setEditing(false);
  };

  return (
    <View style={{ gap: spacing.md }}>
      {book.chapters.map((chapter) => (
        <ChapterRow
          key={chapter.id}
          chapter={chapter}
          active={isCurrent && activeIndex === chapter.index}
          playing={isCurrent && isPlaying}
          onPress={() => onPlayChapter(chapter)}
        />
      ))}

      {notice ? (
        <AppText variant="caption" color="textSecondary">
          {notice}
        </AppText>
      ) : null}

      {editing ? (
        <View style={{ gap: spacing.md }}>
          <TextField
            label="Description with timestamps"
            value={text}
            onChangeText={setText}
            lines={6}
            placeholder={'00:00 Introduction\n05:32 Chapter 1\n18:45 Chapter 2'}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <Button label="Cancel" variant="outline" fill onPress={() => setEditing(false)} />
            <Button label="Detect Chapters" variant="accent" fill onPress={() => void detect()} />
          </View>
        </View>
      ) : (
        <Button label="Edit Chapter List" variant="outline" icon="list" onPress={() => setEditing(true)} />
      )}
    </View>
  );
}
