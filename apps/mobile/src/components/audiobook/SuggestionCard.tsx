import Sparkles from 'lucide-react-native/icons/sparkles';
import { useTranslation } from 'react-i18next';

import { IconButton } from '@/components/ui/IconButton';
import { CAN_EDIT_SUGGESTION_COVERS } from '@/constants/curation';
import { coverService } from '@/services/cover/coverService';
import { requireAccount } from '@/store/authStore';
import { coverFor, isPaintingCover, useSuggestionCoverStore } from '@/store/suggestionCoverStore';
import type { VideoMetadata } from '@/types/youtube';

import { BookCard } from './BookCard';

const PAINT_BUTTON_SIZE = 36;

type SuggestionCardProps = {
  video: VideoMetadata;
  onPress: () => void;
  width?: number;
  loading?: boolean;
};

/**
 * A suggested book: its shared AI cover once painted, its title drawn as a
 * cover until then. Never the video thumbnail, which is wide and shows the
 * channel's branding. While the covers are being edited
 * (CAN_EDIT_SUGGESTION_COVERS), a paint button paints a new cover and saves
 * it for every learner.
 */
export const SuggestionCard = ({ video, onPress, width, loading }: SuggestionCardProps) => {
  const { t } = useTranslation();
  const cover = useSuggestionCoverStore(coverFor(video.videoId));
  const isPainting = useSuggestionCoverStore(isPaintingCover(video.videoId));
  const paint = useSuggestionCoverStore((state) => state.paint);

  const handlePaint = (): void =>
    requireAccount(t('book.signInToPaint'), () => {
      void paint({ videoId: video.videoId, title: video.title, author: video.author });
    });

  return (
    <BookCard
      title={video.title}
      author={video.author}
      coverUri={cover ? coverService.imageUri(cover) : null}
      coverFill="crop"
      hasTitleCover
      onPress={onPress}
      width={width}
      loading={loading}
      coverAccessory={
        CAN_EDIT_SUGGESTION_COVERS ? (
          <IconButton
            icon={Sparkles}
            variant="glass"
            size={PAINT_BUTTON_SIZE}
            loading={isPainting}
            disabled={isPainting}
            onPress={handlePaint}
            accessibilityLabel={t(cover ? 'book.paintNewCoverFor' : 'book.paintCoverFor', { title: video.title })}
          />
        ) : undefined
      }
    />
  );
};
