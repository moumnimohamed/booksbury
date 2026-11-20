import { openBrowserAsync } from 'expo-web-browser';
import { View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { audioSourceService } from '@/services/audio/audioSourceService';
import { useTheme } from '@/theme';
import type { Audiobook, PlaybackProgress } from '@/types/audiobook';
import { chapterCountLabel, formatDate, progressPercent } from '@/utils/bookFormat';
import { formatDuration } from '@/utils/time';

type BookDetailsTabProps = {
  book: Audiobook;
  progress?: PlaybackProgress;
};

function DetailRow({ label, value }: { label: string; value: string }) {
  const { colors, dimensions, spacing } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: spacing.component,
        paddingVertical: spacing.md,
        borderBottomWidth: dimensions.borderWidth,
        borderBottomColor: colors.border,
      }}>
      <AppText variant="bodyLarge" color="textSecondary">
        {label}
      </AppText>
      <AppText variant="bodyLarge" align="right" numberOfLines={2} style={{ flex: 1 }}>
        {value}
      </AppText>
    </View>
  );
}

/** Facts about the book and its listening history. */
export function BookDetailsTab({ book, progress }: BookDetailsTabProps) {
  const { spacing } = useTheme();
  return (
    <View>
      <DetailRow label="Channel" value={book.author} />
      <DetailRow label="Published" value={formatDate(book.publishedAt)} />
      <DetailRow label="Duration" value={book.durationSec > 0 ? formatDuration(book.durationSec) : 'Known once audio is played'} />
      <DetailRow label="Chapters" value={chapterCountLabel(book)} />
      <DetailRow label="Audio" value={audioSourceService.describe(book.audioSource)} />
      <DetailRow label="Progress" value={`${progressPercent(progress)}%`} />
      <DetailRow label="Last listened" value={progress ? formatDate(progress.updatedAt) : 'Never'} />
      <DetailRow label="Added" value={formatDate(book.addedAt)} />
      <Button
        label="Open on YouTube"
        variant="outline"
        style={{ marginTop: spacing.component }}
        onPress={() => void openBrowserAsync(book.sourceUrl)}
      />
    </View>
  );
}
