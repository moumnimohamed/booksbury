import Sparkles from 'lucide-react-native/icons/sparkles';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Box } from '@/components/ui/Box';
import { IconButton } from '@/components/ui/IconButton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Tag } from '@/components/ui/Tag';
import { Tap } from '@/components/ui/Tap';
import { Text } from '@/components/ui/Text';
import { layout } from '@/constants/layout';
import { space } from '@/theme/tokens';
import { progressRatio } from '@/utils/time';

import { Cover } from './Cover';

const styles = StyleSheet.create({
  texts: { flex: 1, gap: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  meta: { flexShrink: 1 },
  state: { marginTop: space[1] },
  coverButton: { marginRight: space[3] },
});

const COVER_WIDTH = 56;
const COVER_BUTTON_SIZE = 40;

type BookListItemProps = {
  title: string;
  author: string;
  coverUri: string | null;
  /** How the cover image fills its box, see Cover. */
  coverFill?: 'crop' | 'blur';
  /** Small line under the author, for example "12 chapters · 5h 20m". */
  meta: string;
  onPress: () => void;
  /** Listening progress, shown as a thin ink bar when started. */
  positionSec?: number;
  durationSec?: number;
  /** Progress as a share from 0 to 1, for books measured otherwise than in seconds (text read aloud). Wins over the position. */
  progress?: number;
  /** A short neutral badge next to the meta line, such as the language of a text: "Fr". */
  badge?: { text: string; spokenLabel: string };
  /** A state worth a word, such as "No audio yet". Shown as a neutral tag in place of the progress bar. */
  status?: string;
  /** Shows a round button that generates a cover from the title. */
  onGenerateCover?: () => void;
  isGeneratingCover?: boolean;
};

/** Library row, a bordered card: a small tall cover, the title, the author, a status or the progress, and an optional cover button. */
export const BookListItem = ({
  title,
  author,
  coverUri,
  coverFill,
  meta,
  onPress,
  positionSec = 0,
  durationSec = 0,
  progress,
  badge,
  status,
  onGenerateCover,
  isGeneratingCover = false,
}: BookListItemProps) => {
  const { t } = useTranslation();
  const ratio = progress ?? progressRatio(positionSec, durationSec);
  const spokenLabel = [title, author, badge?.spokenLabel].filter((part) => !!part).join(', ');

  return (
    <Box row align="center" bg="surface0" radius="md" border shadow="card">
      {/* The cover button is a sibling of the row's tap area, not a child, so screen readers reach both. */}
      <Tap onPress={onPress} accessibilityLabel={spokenLabel} row flex align="center" gap={3} p={3}>
        <Cover uri={coverUri} fill={coverFill} width={COVER_WIDTH} aspectRatio={layout.coverAspectRatio} radius="sm" />
        <View style={styles.texts}>
          <Text variant="headline" numberOfLines={1}>
            {title}
          </Text>
          {!!author && (
            <Text variant="label" color="inkMuted" numberOfLines={1}>
              {author}
            </Text>
          )}
          <View style={styles.metaRow}>
            {!!badge && <Tag label={badge.text} />}
            <Text variant="caption" color="inkSubtle" numberOfLines={1} style={styles.meta}>
              {meta}
            </Text>
          </View>
          {!!status && (
            <View style={styles.state}>
              <Tag label={status} />
            </View>
          )}
          {!status && ratio > 0 && <ProgressBar value={ratio} accessibilityLabel={t('book.listeningProgress')} style={styles.state} />}
        </View>
      </Tap>
      {!!onGenerateCover && (
        <IconButton
          icon={Sparkles}
          size={COVER_BUTTON_SIZE}
          onPress={onGenerateCover}
          loading={isGeneratingCover}
          accessibilityLabel={t('book.generateCoverFor', { title })}
          style={styles.coverButton}
        />
      )}
    </Box>
  );
};
