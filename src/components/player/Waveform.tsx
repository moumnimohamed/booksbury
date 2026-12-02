import { memo, useMemo, useState } from 'react';
import type { GestureResponderEvent, LayoutChangeEvent } from 'react-native';

import { Box } from '@/components/ui/box';
import { HStack } from '@/components/ui/hstack';
import { Text } from '@/components/ui/text';
import { layout } from '@/constants/layout';
import { readerColors } from '@/constants/readerColors';
import { formatClock, progressRatio } from '@/utils/time';
import { barCount, waveformBars } from '@/utils/waveform';

type WaveformProps = {
  /** Seeds the bar pattern, usually the book id. */
  seed: string;
  positionSec: number;
  durationSec: number;
  onSeek: (positionSec: number) => void;
  /**
   * `theme` follows the app theme. `onLight` and `onDark` are for the
   * reading page, whose color does not follow the theme.
   */
  tone?: 'theme' | 'onLight' | 'onDark';
};

type BarsProps = { heights: number[]; playedBars: number; tone: NonNullable<WaveformProps['tone']> };

/** Only re-renders when the number of played bars changes. */
const Bars = memo(function Bars({ heights, playedBars, tone }: BarsProps) {
  const unplayed = { theme: 'bg-primary', onLight: '', onDark: '' }[tone];
  const unplayedColor = { theme: undefined, onLight: readerColors.ink, onDark: readerColors.mutedOnDark }[tone];
  return (
    <HStack className="items-center" style={{ gap: layout.waveformBarGap, height: layout.waveformHeight }}>
      {heights.map((value, index) => (
        <Box
          key={index}
          className={`rounded-full ${index < playedBars ? 'bg-brand' : unplayed}`}
          style={{
            width: layout.waveformBarWidth,
            height: Math.max(layout.waveformBarWidth, value * layout.waveformHeight),
            backgroundColor: index < playedBars ? undefined : unplayedColor,
          }}
        />
      ))}
    </HStack>
  );
});

/**
 * Seek bar drawn as a waveform, as in the Figma player: elapsed time on the
 * left, length on the right, played bars in coral. Tap or drag to seek.
 */
export function Waveform({ seed, positionSec, durationSec, onSeek, tone = 'theme' }: WaveformProps) {
  const [width, setWidth] = useState(0);
  const [dragSec, setDragSec] = useState<number | null>(null);
  const known = durationSec > 0;

  const heights = useMemo(
    () => waveformBars(seed, barCount(width, layout.waveformBarWidth, layout.waveformBarGap)),
    [seed, width],
  );

  const shownSec = dragSec ?? positionSec;
  const playedBars = Math.round(progressRatio(shownSec, durationSec) * heights.length);

  const positionAt = (event: GestureResponderEvent): number => {
    const ratio = width > 0 ? Math.min(Math.max(event.nativeEvent.locationX / width, 0), 1) : 0;
    return ratio * durationSec;
  };

  const timeClass = tone === 'theme' ? 'text-muted-foreground' : '';
  const timeColor = { theme: undefined, onLight: readerColors.muted, onDark: readerColors.mutedOnDark }[tone];

  return (
    <HStack className="items-center gap-3">
      <Text size="sm" className={`min-w-11 ${timeClass}`} style={{ color: timeColor }}>
        {formatClock(shownSec)}
      </Text>
      <Box
        className="flex-1 justify-center"
        style={{ height: layout.waveformHeight }}
        onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Playback position"
        accessibilityValue={{ text: `${formatClock(shownSec)} of ${formatClock(durationSec)}` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) => onSeek(positionSec + (event.nativeEvent.actionName === 'increment' ? 30 : -30))}
        onStartShouldSetResponder={() => known}
        onMoveShouldSetResponder={() => known}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(event) => setDragSec(positionAt(event))}
        onResponderMove={(event) => setDragSec(positionAt(event))}
        onResponderRelease={(event) => {
          setDragSec(null);
          onSeek(positionAt(event));
        }}
        onResponderTerminate={() => setDragSec(null)}>
        {/* The bars ignore touches so locationX is always measured on this view. */}
        <Box pointerEvents="none">
          <Bars heights={heights} playedBars={playedBars} tone={tone} />
        </Box>
      </Box>
      <Text size="sm" className={`min-w-11 text-right ${timeClass}`} style={{ color: timeColor }}>
        {known ? formatClock(durationSec) : '--:--'}
      </Text>
    </HStack>
  );
}
