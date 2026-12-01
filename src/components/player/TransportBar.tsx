import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Icon, type IconName } from '@/components/ui/Icon';
import { useTheme } from '@/theme';

type TransportBarProps = {
  isPlaying: boolean;
  isBuffering: boolean;
  skipBackSec: number;
  skipForwardSec: number;
  rate: number;
  onToggle: () => void;
  onSkipBack: () => void;
  onSkipForward: () => void;
  /** Opens the chapter list. Hidden when the book has a single chapter. */
  onChapters?: () => void;
  onRate: () => void;
};

type BarButtonProps = {
  label: string;
  onPress: () => void;
  children: ReactNode;
};

function BarButton({ label, onPress, children }: BarButtonProps) {
  const { dimensions } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={dimensions.hitSlop}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        width: dimensions.roundButton,
        height: dimensions.roundButton,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.6 : 1,
      })}>
      {children}
    </Pressable>
  );
}

/** Circular arrow with the number of seconds drawn in its center. */
function SkipGlyph({ icon, seconds }: { icon: IconName; seconds: number }) {
  const { dimensions } = useTheme();
  return (
    <View style={{ width: dimensions.icon.lg, height: dimensions.icon.lg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={dimensions.icon.lg} color="iconOnBar" style={{ position: 'absolute' }} />
      <AppText variant="micro" color="textOnBar" style={{ marginTop: dimensions.icon.lg / 8, fontSize: 9 }}>
        {seconds}
      </AppText>
    </View>
  );
}

/**
 * The dark pill at the bottom of the Figma player: chapters, skip back,
 * play or pause, skip forward and speed.
 */
export function TransportBar({
  isPlaying,
  isBuffering,
  skipBackSec,
  skipForwardSec,
  rate,
  onToggle,
  onSkipBack,
  onSkipForward,
  onChapters,
  onRate,
}: TransportBarProps) {
  const { colors, dimensions, radius, shadows, spacing } = useTheme();
  const { height, playButton } = dimensions.transport;

  return (
    <View
      style={[
        {
          height,
          borderRadius: radius.pill,
          backgroundColor: colors.bar,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: spacing.md,
        },
        shadows.floating,
      ]}>
      {onChapters ? (
        <BarButton label="Chapters" onPress={onChapters}>
          <Icon name="list" color="iconOnBarMuted" />
        </BarButton>
      ) : (
        <View style={{ width: dimensions.roundButton }} />
      )}
      <BarButton label={`Back ${skipBackSec} seconds`} onPress={onSkipBack}>
        <SkipGlyph icon="rotate-left" seconds={skipBackSec} />
      </BarButton>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
        style={({ pressed }) => ({
          width: playButton,
          height: playButton,
          borderRadius: radius.pill,
          // Coral when paused, light with a coral pause sign while playing, as in Figma.
          backgroundColor: isPlaying ? colors.textOnBar : colors.accent,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.85 : 1,
        })}>
        {isBuffering ? (
          <ActivityIndicator color={isPlaying ? colors.accent : colors.textOnAccent} />
        ) : (
          <Icon
            name={isPlaying ? 'pause' : 'play'}
            size={dimensions.icon.md}
            color={isPlaying ? 'accent' : 'textOnAccent'}
          />
        )}
      </Pressable>
      <BarButton label={`Forward ${skipForwardSec} seconds`} onPress={onSkipForward}>
        <SkipGlyph icon="rotate-right" seconds={skipForwardSec} />
      </BarButton>
      <BarButton label={`Speed ${rate}x. Change speed`} onPress={onRate}>
        <AppText variant="label" color="iconOnBarMuted">
          {rate}x
        </AppText>
      </BarButton>
    </View>
  );
}
