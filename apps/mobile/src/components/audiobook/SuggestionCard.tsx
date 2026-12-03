import { coverService } from '@/services/cover/coverService';
import { coverFor, useSuggestionCoverStore } from '@/store/suggestionCoverStore';
import type { VideoMetadata } from '@/types/youtube';

import { BookCard } from './BookCard';

type SuggestionCardProps = {
  video: VideoMetadata;
  onPress: () => void;
  width?: number;
  loading?: boolean;
};

/**
 * A suggested public-domain book: its AI cover once painted, its title drawn
 * as a cover until then. Never the video thumbnail, which is wide and shows
 * the channel's branding.
 */
export const SuggestionCard = ({ video, onPress, width, loading }: SuggestionCardProps) => {
  const cover = useSuggestionCoverStore(coverFor(video.videoId));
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
    />
  );
};
