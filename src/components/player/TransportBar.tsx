import type { LucideIcon } from 'lucide-react-native';
import { List, Pause, Play, RotateCcw, RotateCw } from 'lucide-react-native';
import type { ReactNode } from 'react';

import { Box } from '@/components/ui/box';
import { HStack } from '@/components/ui/hstack';
import { Icon } from '@/components/ui/icon';
import { Pressable } from '@/components/ui/pressable';
import { Spinner } from '@/components/ui/spinner';
import { Text } from '@/components/ui/text';
import { useThemeColor } from '@/hooks/useThemeColor';

type TransportBarProps = {
  isPlaying: boolean;
  isBuffering: boolean;
  skipBackSec: number;
  skipForwardSec: number;
  rate: number;
  onToggle: () => void;
  onSkipBack: () => void;
  onSkipForward: () => void;
  /** Opens the chapter list. The button is hidden without it. */
  onChapters?: () => void;
  onRate: () => void;
};

function BarButton({ label, onPress, children }: { label: string; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityLabel={label}
      className="h-12 w-12 items-center justify-center data-[active=true]:opacity-60">
      {children}
    </Pressable>
  );
}

/** Circular arrow with the number of seconds drawn in its center. */
function SkipGlyph({ icon, seconds }: { icon: LucideIcon; seconds: number }) {
  return (
    <Box className="h-8 w-8 items-center justify-center">
      <Icon as={icon} className="absolute h-8 w-8 text-bar-foreground" />
      <Text className="mt-1 text-[9px] text-bar-foreground">{seconds}</Text>
    </Box>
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
  const brand = useThemeColor('brand');
  return (
    <HStack className="h-[72px] items-center justify-between rounded-full bg-bar px-3 shadow-xl">
      {onChapters ? (
        <BarButton label="Chapters" onPress={onChapters}>
          <Icon as={List} size="xl" className="text-bar-muted" />
        </BarButton>
      ) : (
        <Box className="w-12" />
      )}
      <BarButton label={`Back ${skipBackSec} seconds`} onPress={onSkipBack}>
        <SkipGlyph icon={RotateCcw} seconds={skipBackSec} />
      </BarButton>
      <Pressable
        onPress={onToggle}
        accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
        // Coral when paused, light with a coral pause sign while playing, as in Figma.
        className={`h-14 w-14 items-center justify-center rounded-full data-[active=true]:opacity-85 ${isPlaying ? 'bg-bar-foreground' : 'bg-brand'}`}>
        {isBuffering ? (
          <Spinner color={isPlaying ? brand : '#FFFFFF'} />
        ) : (
          <Icon as={isPlaying ? Pause : Play} size="xl" className={isPlaying ? 'text-brand' : 'text-brand-foreground'} />
        )}
      </Pressable>
      <BarButton label={`Forward ${skipForwardSec} seconds`} onPress={onSkipForward}>
        <SkipGlyph icon={RotateCw} seconds={skipForwardSec} />
      </BarButton>
      <BarButton label={`Speed ${rate}x. Change speed`} onPress={onRate}>
        <Text className="font-label text-bar-muted">{rate}x</Text>
      </BarButton>
    </HStack>
  );
}
