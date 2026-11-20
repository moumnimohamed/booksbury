import Slider from '@react-native-community/slider';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { useTheme } from '@/theme';
import { formatClock } from '@/utils/time';

type SeekBarProps = {
  positionSec: number;
  durationSec: number;
  onSeek: (positionSec: number) => void;
  disabled?: boolean;
};

/** Scrubber with the elapsed and remaining time. */
export function SeekBar({ positionSec, durationSec, onSeek, disabled = false }: SeekBarProps) {
  const { colors, spacing } = useTheme();
  // While the thumb is dragged, show where it is and not where playback is.
  const [dragSec, setDragSec] = useState<number | null>(null);
  const shownSec = dragSec ?? positionSec;
  const known = durationSec > 0;

  return (
    <View style={{ gap: spacing.xs }}>
      <Slider
        value={known ? Math.min(shownSec, durationSec) : 0}
        minimumValue={0}
        maximumValue={known ? durationSec : 1}
        disabled={disabled || !known}
        minimumTrackTintColor={colors.accent}
        maximumTrackTintColor={colors.border}
        thumbTintColor={colors.primary}
        onValueChange={setDragSec}
        onSlidingComplete={(value) => {
          setDragSec(null);
          onSeek(value);
        }}
        accessibilityLabel="Playback position"
      />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <AppText variant="caption" color="textSecondary">
          {formatClock(shownSec)}
        </AppText>
        <AppText variant="caption" color="textSecondary">
          {known ? `-${formatClock(durationSec - shownSec)}` : '--:--'}
        </AppText>
      </View>
    </View>
  );
}
