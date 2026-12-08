import { useRouter } from 'expo-router';
import type { LucideIcon } from 'lucide-react-native';
import Download from 'lucide-react-native/icons/download';
import List from 'lucide-react-native/icons/list';
import RotateCcw from 'lucide-react-native/icons/rotate-ccw';
import RotateCw from 'lucide-react-native/icons/rotate-cw';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Glass } from '@/components/ui/Glass';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Tap } from '@/components/ui/Tap';
import { Text } from '@/components/ui/Text';
import { useAudience } from '@/hooks/useAudience';
import { useBookPlayer } from '@/hooks/useBookPlayer';
import { supportsLocalFiles } from '@/services/audio/audioSourceService';
import { useAudioDownloadStore } from '@/store/audioDownloadStore';
import { useFlashcardStore } from '@/store/flashcardStore';
import { sizes, space } from '@/theme/tokens';
import type { Audiobook } from '@/types/audiobook';
import { formatMegabytes } from '@/utils/bookFormat';
import { chapterBounds } from '@/utils/chapterText';

import { PlayButton } from './PlayButton';
import { Scrubber } from './Scrubber';

/** The speed and cards pills. Narrower than a `Chip`: five controls share one row on a small phone. */
const PILL_HEIGHT = 36;
const SPEED_PILL_WIDTH = 56;
const SKIP_SIZE = 40;
const SKIP_ICON = 34;
const CHAPTERS_SIZE = 32;

const styles = StyleSheet.create({
  content: { paddingHorizontal: space[3], paddingVertical: space[3], gap: space[1] },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pill: { height: PILL_HEIGHT },
  speedPill: { minWidth: SPEED_PILL_WIDTH },
  cardsPill: { flexShrink: 1 },
  skip: { width: SKIP_SIZE, height: SKIP_SIZE },
  skipGlyph: { alignItems: 'center', justifyContent: 'center' },
  missing: { gap: space[2] },
});

type SkipButtonProps = {
  icon: LucideIcon;
  seconds: number;
  label: string;
  onPress: () => void;
};

/** A circular arrow with the number of seconds written in its centre. */
const SkipButton = ({ icon, seconds, label, onPress }: SkipButtonProps) => {
  const { touch } = useAudience();
  return (
    <Tap
      center
      radius="pill"
      pressedBg="surface200"
      onPress={onPress}
      hitSlop={Math.max(0, (touch - SKIP_SIZE) / 2)}
      accessibilityLabel={label}
      style={styles.skip}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.skipGlyph]}>
        <Icon as={icon} size={SKIP_ICON} />
      </View>
      <Text variant="caption">{seconds}</Text>
    </Tap>
  );
};

/** Shown instead of the controls while a book has no audio. */
const MissingAudio = ({ book }: { book: Audiobook }) => {
  const { t } = useTranslation();
  const router = useRouter();
  const download = useAudioDownloadStore((state) => state.activeDownloads[book.id]);
  const downloadError = useAudioDownloadStore((state) => state.downloadErrors[book.id]);
  const startDownload = useAudioDownloadStore((state) => state.start);

  if (download) {
    const ratio = download.totalBytes > 0 ? download.receivedBytes / download.totalBytes : 0;
    return (
      <View style={styles.missing}>
        <ProgressBar value={ratio} accessibilityLabel={t('player.audioDownload')} />
        <Text variant="label" color="inkMuted" align="center">
          {download.totalBytes > 0
            ? t('player.downloadingAudio', { received: formatMegabytes(download.receivedBytes), total: formatMegabytes(download.totalBytes) })
            : t('player.findingAudio')}
        </Text>
      </View>
    );
  }

  const canDownload = supportsLocalFiles && !!book.videoId;
  return (
    <View style={styles.missing}>
      <Text variant="label" color="inkMuted" align="center">
        {t('player.noAudioYet')}
      </Text>
      {!!downloadError && (
        <Text variant="caption" color="danger" align="center">
          {downloadError}
        </Text>
      )}
      {canDownload && (
        <Button
          variant="ink"
          icon={Download}
          label={downloadError ? t('common.tryAgain') : t('player.downloadAudio')}
          full
          onPress={() => void startDownload(book.id)}
        />
      )}
      <Button
        variant="ghost"
        size="sm"
        label={t('player.otherAudioOptions')}
        full
        onPress={() => router.push({ pathname: '/book/[id]/audio', params: { id: book.id } })}
      />
    </View>
  );
};

type AudioPlayerProps = {
  book: Audiobook;
  /** `chapter` makes the scrubber span the chapter being played. `book` spans the whole book. */
  scope?: 'book' | 'chapter';
  /** Opens the chapter list. The list button is hidden only when this is not given. */
  onChapters?: () => void;
  /** A stronger glass, for a reading page under the player that does not follow the app theme. */
  strong?: boolean;
};

/**
 * The glass player that floats over the transcript: scrubber and times, then
 * speed, skip back, play or pause, skip forward and the cards of this book.
 * Play is the one yellow of the screen.
 */
export const AudioPlayer = ({ book, scope = 'book', onChapters, strong = false }: AudioPlayerProps) => {
  const { t } = useTranslation();
  const router = useRouter();
  const player = useBookPlayer(book);
  const cardCount = useFlashcardStore((state) => state.cards.filter((card) => card.bookId === book.id).length);

  // In chapter scope the scrubber runs from the chapter start to its end.
  const isByChapter = scope === 'chapter' && book.chapters.length > 1;
  const bounds = isByChapter ? chapterBounds(book.chapters, player.chapterIndex, player.durationSec) : { startSec: 0, endSec: player.durationSec };
  const spanStart = bounds.startSec;
  const spanLength = Math.max(0, bounds.endSec - bounds.startSec);

  const handleOpenCards = (): void => {
    router.navigate({ pathname: '/library', params: { section: 'flashcards' } });
  };

  return (
    <Glass radius="lg" strong={strong} contentStyle={styles.content}>
      {player.hasAudio ? (
        <>
          {!!player.error && (
            <Text variant="caption" color="danger" align="center">
              {player.error}
            </Text>
          )}
          <Scrubber
            positionSec={Math.min(Math.max(player.positionSec - spanStart, 0), spanLength)}
            durationSec={spanLength}
            onSeek={(value) => void player.seekTo(spanStart + value)}>
            {!!onChapters && <IconButton icon={List} variant="plain" size={CHAPTERS_SIZE} accessibilityLabel={t('player.chapters')} onPress={onChapters} />}
          </Scrubber>
          <View style={styles.controls}>
            <Tap
              center
              px={3}
              bg="surface0"
              border
              radius="pill"
              pressedBg="surface100"
              hitSlop={6}
              onPress={player.cycleRate}
              accessibilityLabel={t('player.speedLabel', { rate: player.rate })}
              style={[styles.pill, styles.speedPill]}>
              <Text variant="label" numberOfLines={1}>
                {t('player.speedValue', { rate: player.rate })}
              </Text>
            </Tap>
            <SkipButton
              icon={RotateCcw}
              seconds={player.skipBackSec}
              label={t('player.skipBack', { count: player.skipBackSec })}
              onPress={() => void player.skipBack()}
            />
            <PlayButton variant="primary" size={sizes.playSize} isPlaying={player.isPlaying} isBuffering={player.isBuffering} onPress={player.toggle} />
            <SkipButton
              icon={RotateCw}
              seconds={player.skipForwardSec}
              label={t('player.skipForward', { count: player.skipForwardSec })}
              onPress={() => void player.skipForward()}
            />
            <Tap
              center
              px={3}
              bg="surface0"
              border
              radius="pill"
              pressedBg="surface100"
              hitSlop={6}
              onPress={handleOpenCards}
              accessibilityLabel={t('player.cardsLabel', { count: cardCount })}
              style={[styles.pill, styles.cardsPill]}>
              <Text variant="label" numberOfLines={1}>
                {t('player.cards', { count: cardCount })}
              </Text>
            </Tap>
          </View>
        </>
      ) : (
        <MissingAudio book={book} />
      )}
    </Glass>
  );
};
