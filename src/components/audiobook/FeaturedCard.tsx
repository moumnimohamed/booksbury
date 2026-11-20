import { BlurTargetView, BlurView } from 'expo-blur';
import { useRef, type ComponentRef } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import { useTheme } from '@/theme';
import type { Audiobook, PlaybackProgress } from '@/types/audiobook';
import { formatDuration } from '@/utils/time';

import { Cover } from './Cover';

type FeaturedCardProps = {
  book: Audiobook;
  progress?: PlaybackProgress;
  onPress: () => void;
  onPlay: () => void;
  onToggleSaved: () => void;
};

/** Blur strength matching the 20px background blur of the design. */
const BLUR_INTENSITY = 20;

function listenLabel(book: Audiobook, progress?: PlaybackProgress): string {
  if (!(book.durationSec > 0)) return 'Listen';
  const started = progress && !progress.finished && progress.positionSec > 0;
  return started
    ? `${formatDuration(book.durationSec - progress.positionSec)} left`
    : `${formatDuration(book.durationSec)} Listen`;
}

/** Hero card of the Home screen (Figma node 930:1598). */
export function FeaturedCard({ book, progress, onPress, onPlay, onToggleSaved }: FeaturedCardProps) {
  const { colors, dimensions, radius, spacing } = useTheme();
  const blurTarget = useRef<ComponentRef<typeof View>>(null);

  const glass = (
    <BlurView
      pointerEvents="none"
      blurTarget={blurTarget}
      blurMethod="dimezisBlurViewSdk31Plus"
      intensity={BLUR_INTENSITY}
      tint="default"
      style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.glass }}
    />
  );

  return (
    <View
      style={{
        aspectRatio: dimensions.hero.aspectRatio,
        borderRadius: radius.lg,
        overflow: 'hidden',
        backgroundColor: colors.imagePlaceholder,
      }}>
      <BlurTargetView ref={blurTarget} style={{ flex: 1 }}>
        <Cover uri={book.thumbnailUrl} height="100%" borderRadius={radius.none} />
      </BlurTargetView>

      {/* Opens the book. Sits under the other controls so they stay separate buttons. */}
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${book.title} by ${book.author}`}
        style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
      />

      <Pressable
        onPress={onToggleSaved}
        hitSlop={dimensions.hitSlop}
        accessibilityRole="button"
        accessibilityLabel={book.saved ? 'Remove from saved' : 'Save'}
        accessibilityState={{ selected: book.saved }}
        style={{
          position: 'absolute',
          top: spacing.md,
          right: spacing.md,
          width: dimensions.hero.glassButton,
          height: dimensions.hero.glassButton,
          borderRadius: radius.lg,
          overflow: 'hidden',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        {glass}
        <Icon name="save-light" color={book.saved ? 'accent' : undefined} />
      </Pressable>

      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          right: 0,
          bottom: 0,
          left: 0,
          minHeight: dimensions.hero.overlayHeight,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.md,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          overflow: 'hidden',
        }}>
        {glass}
        <View pointerEvents="none" style={{ flex: 1 }}>
          <AppText variant="heading" color="textOnImage" numberOfLines={2}>
            {book.title}
          </AppText>
        </View>

        <View pointerEvents="box-none" style={{ maxWidth: '42%', gap: spacing.sm }}>
          <Pressable
            onPress={onPlay}
            hitSlop={dimensions.hitSlop}
            accessibilityRole="button"
            accessibilityLabel="Play"
            style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <View
              style={{
                width: dimensions.avatar,
                height: dimensions.avatar,
                borderRadius: radius.pill,
                backgroundColor: colors.textOnImage,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              {/* The Figma polygon points up and is rotated a quarter turn. */}
              <Icon name="play-triangle" size={spacing.sm} style={{ transform: [{ rotate: '90deg' }] }} />
            </View>
            <AppText variant="body" color="textOnImage" numberOfLines={1} style={{ flexShrink: 1 }}>
              {listenLabel(book, progress)}
            </AppText>
          </Pressable>
          <View pointerEvents="none" style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <Cover
              uri={book.thumbnailUrl}
              width={dimensions.avatar}
              height={dimensions.avatar}
              borderRadius={radius.pill}
            />
            <AppText variant="body" color="textOnImage" numberOfLines={1} style={{ flexShrink: 1 }}>
              {book.author}
            </AppText>
          </View>
        </View>
      </View>
    </View>
  );
}
