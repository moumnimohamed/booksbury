import { memo, useMemo, useState } from 'react';
import { View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { useTheme, type ColorToken } from '@/theme';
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

type BarsProps = {
  heights: number[];
  playedBars: number;
  played: ColorToken;
  unplayed: ColorToken;
};

/** Only re-renders when the number of played bars changes. */
const Bars = memo(function Bars({ heights, playedBars, played, unplayed }: BarsProps) {
  const { colors, dimensions, radius } = useTheme();
  const { barWidth, barGap, height } = dimensions.waveform;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: barGap, height }}>
      {heights.map((value, index) => (
        <View
          key={index}
          style={{
            width: barWidth,
            height: Math.max(barWidth, value * height),
            borderRadius: radius.pill,
            backgroundColor: index < playedBars ? colors[played] : colors[unplayed],
          }}
        />
      ))}
    </View>
  );
});

/**
 * Seek bar drawn as a waveform, as in the Figma player: elapsed time on the
 * left, length on the right, played bars in coral. Tap or drag to seek.
 */
export function Waveform({ seed, positionSec, durationSec, onSeek, tone = 'theme' }: WaveformProps) {
  const { dimensions, spacing } = useTheme();
  const [width, setWidth] = useState(0);
  const [dragSec, setDragSec] = useState<number | null>(null);
  const known = durationSec > 0;

  const heights = useMemo(
    () => waveformBars(seed, barCount(width, dimensions.waveform.barWidth, dimensions.waveform.barGap)),
    [seed, width, dimensions.waveform.barWidth, dimensions.waveform.barGap],
  );

  const shownSec = dragSec ?? positionSec;
  const playedBars = Math.round(progressRatio(shownSec, durationSec) * heights.length);

  const positionAt = (event: GestureResponderEvent): number => {
    const ratio = width > 0 ? Math.min(Math.max(event.nativeEvent.locationX / width, 0), 1) : 0;
    return ratio * durationSec;
  };

  const timeColor: ColorToken = { theme: 'textSecondary', onLight: 'readerMuted', onDark: 'readerMutedOnDark' }[tone] as ColorToken;
  const unplayedColor: ColorToken = { theme: 'primary', onLight: 'readerInk', onDark: 'readerMutedOnDark' }[tone] as ColorToken;

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
      <AppText variant="caption" color={timeColor} style={{ minWidth: 44 }}>
        {formatClock(shownSec)}
      </AppText>
      <View
        style={{ flex: 1, height: dimensions.waveform.height, justifyContent: 'center' }}
        onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Playback position"
        accessibilityValue={{ text: `${formatClock(shownSec)} of ${formatClock(durationSec)}` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) =>
          onSeek(positionSec + (event.nativeEvent.actionName === 'increment' ? 30 : -30))
        }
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
        <View pointerEvents="none">
          <Bars
            heights={heights}
            playedBars={playedBars}
            played="accent"
            unplayed={unplayedColor}
          />
        </View>
      </View>
      <AppText variant="caption" color={timeColor} align="right" style={{ minWidth: 44 }}>
        {known ? formatClock(durationSec) : '--:--'}
      </AppText>
    </View>
  );
}
