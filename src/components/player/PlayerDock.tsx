import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useBookPlayer } from '@/hooks/useBookPlayer';
import { supportsLocalFiles } from '@/services/audio/audioSourceService';
import { useAudioDownloadStore } from '@/store/audioDownloadStore';
import { useTheme } from '@/theme';
import type { Audiobook } from '@/types/audiobook';
import { chapterBounds } from '@/utils/chapterText';

import { TransportBar } from './TransportBar';
import { Waveform } from './Waveform';

const megabytes = (bytes: number): string => `${Math.round(bytes / (1024 * 1024))} MB`;

/** Shown instead of the controls while a book has no audio. */
function MissingAudio({ book }: { book: Audiobook }) {
  const router = useRouter();
  const { spacing } = useTheme();
  const download = useAudioDownloadStore((state) => state.active[book.id]);
  const error = useAudioDownloadStore((state) => state.errors[book.id]);
  const start = useAudioDownloadStore((state) => state.start);

  if (download) {
    const ratio = download.totalBytes > 0 ? download.receivedBytes / download.totalBytes : 0;
    return (
      <View style={{ gap: spacing.sm }}>
        <ProgressBar value={ratio} />
        <AppText variant="caption" color="textSecondary" align="center">
          {download.totalBytes > 0
            ? `Downloading audio, ${megabytes(download.receivedBytes)} of ${megabytes(download.totalBytes)}`
            : 'Finding the audio'}
        </AppText>
      </View>
    );
  }

  const canDownload = supportsLocalFiles && !!book.videoId;
  return (
    <View style={{ gap: spacing.sm }}>
      {error ? (
        <AppText variant="caption" color="error" align="center">
          {error}
        </AppText>
      ) : null}
      {canDownload ? (
        <Button label={error ? 'Try again' : 'Download audio'} icon="chevron-down" onPress={() => void start(book.id)} />
      ) : null}
      <Button
        label="Other audio options"
        variant="ghost"
        onPress={() => router.push({ pathname: '/book/[id]/audio', params: { id: book.id } })}
      />
    </View>
  );
}

type PlayerDockProps = {
  book: Audiobook;
  /**
   * `chapter` makes the waveform span the chapter being played (the reader,
   * as in the Figma Text frame). `book` spans the whole book.
   */
  scope?: 'book' | 'chapter';
  /** The reading page under the dock, when it does not follow the app theme. */
  page?: 'light' | 'dark';
  /** Opens the chapter list. The list button is hidden only when this is not given. */
  onChapters?: () => void;
};

/** Waveform and transport bar pinned to the bottom of the player and reader screens. */
export function PlayerDock({ book, scope = 'book', page, onChapters }: PlayerDockProps) {
  const insets = useSafeAreaInsets();
  const { spacing } = useTheme();
  const player = useBookPlayer(book);

  // In chapter scope the waveform runs from the chapter start to its end.
  const byChapter = scope === 'chapter' && book.chapters.length > 1;
  const bounds = byChapter
    ? chapterBounds(book.chapters, player.chapterIndex, player.durationSec)
    : { startSec: 0, endSec: player.durationSec };
  const waveStart = bounds.startSec;
  const waveLength = Math.max(0, bounds.endSec - bounds.startSec);

  return (
    <View style={{ paddingHorizontal: spacing.screen, paddingBottom: Math.max(insets.bottom, spacing.lg), gap: spacing.lg }}>
      {!player.hasAudio ? (
        <MissingAudio book={book} />
      ) : (
        <>
          {player.error ? (
            <AppText variant="caption" color="error" align="center">
              {player.error}
            </AppText>
          ) : null}
          <Waveform
            seed={byChapter ? `${book.id}:${player.chapterIndex}` : book.id}
            positionSec={Math.min(Math.max(player.positionSec - waveStart, 0), waveLength)}
            durationSec={waveLength}
            onSeek={(value) => void player.seekTo(waveStart + value)}
            tone={page === 'dark' ? 'onDark' : page === 'light' ? 'onLight' : 'theme'}
          />
          <TransportBar
            isPlaying={player.isPlaying}
            isBuffering={player.isBuffering}
            skipBackSec={player.skipBackSec}
            skipForwardSec={player.skipForwardSec}
            rate={player.rate}
            onToggle={player.toggle}
            onSkipBack={() => void player.skipBack()}
            onSkipForward={() => void player.skipForward()}
            onRate={player.cycleRate}
            onChapters={onChapters}
          />
        </>
      )}
    </View>
  );
}
