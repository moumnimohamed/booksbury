import { ActivityIndicator, Pressable, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Icon, type IconName } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { useTheme } from '@/theme';

type PlayerControlsProps = {
  isPlaying: boolean;
  isBuffering: boolean;
  skipBackSec: number;
  skipForwardSec: number;
  hasPrevious: boolean;
  hasNext: boolean;
  onToggle: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onSkipBack: () => void;
  onSkipForward: () => void;
};

type SkipButtonProps = {
  icon: IconName;
  seconds: number;
  label: string;
  onPress: () => void;
};

/** Circular arrow with the number of seconds drawn in its center. */
function SkipButton({ icon, seconds, label, onPress }: SkipButtonProps) {
  const { dimensions } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={dimensions.hitSlop}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        width: dimensions.icon.lg,
        height: dimensions.icon.lg,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.6 : 1,
      })}>
      <Icon name={icon} size={dimensions.icon.lg} color="icon" style={{ position: 'absolute' }} />
      {/* Sits in the lower part of the arrow, which is its optical center. */}
      <AppText variant="micro" style={{ marginTop: dimensions.icon.lg / 8 }}>
        {seconds}
      </AppText>
    </Pressable>
  );
}

/** Transport row: previous chapter, skip back, play or pause, skip forward, next chapter. */
export function PlayerControls({
  isPlaying,
  isBuffering,
  skipBackSec,
  skipForwardSec,
  hasPrevious,
  hasNext,
  onToggle,
  onPrevious,
  onNext,
  onSkipBack,
  onSkipForward,
}: PlayerControlsProps) {
  const { colors, dimensions, radius } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <IconButton icon="previous" label="Previous chapter" onPress={onPrevious} disabled={!hasPrevious} color="icon" />
      <SkipButton
        icon="rotate-left"
        seconds={skipBackSec}
        label={`Back ${skipBackSec} seconds`}
        onPress={onSkipBack}
      />
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
        style={({ pressed }) => ({
          width: dimensions.player.playButton,
          height: dimensions.player.playButton,
          borderRadius: radius.pill,
          backgroundColor: colors.primary,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.85 : 1,
        })}>
        {isBuffering ? (
          <ActivityIndicator color={colors.iconOnPrimary} />
        ) : (
          <Icon name={isPlaying ? 'pause' : 'play'} size={dimensions.icon.lg} color="iconOnPrimary" />
        )}
      </Pressable>
      <SkipButton
        icon="rotate-right"
        seconds={skipForwardSec}
        label={`Forward ${skipForwardSec} seconds`}
        onPress={onSkipForward}
      />
      <IconButton icon="next" label="Next chapter" onPress={onNext} disabled={!hasNext} color="icon" />
    </View>
  );
}
