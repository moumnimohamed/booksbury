import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';

import { Text } from '@/components/ui/Text';
import { layout } from '@/constants/layout';
import { useAudience } from '@/hooks/useAudience';
import { useTheme } from '@/hooks/useTheme';
import { radius, space } from '@/theme/tokens';
import { spokenTime } from '@/utils/spokenTime';
import { clamp, formatClock, progressRatio } from '@/utils/time';

/** Height of the strip that takes the touches. The track is drawn in its middle. */
const AREA_HEIGHT = space[5];
/** Seconds moved by one swipe up or down with a screen reader. */
const ADJUST_STEP_SEC = 30;

const styles = StyleSheet.create({
  area: { height: AREA_HEIGHT, justifyContent: 'center' },
  track: { height: layout.scrubberTrack, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  thumb: {
    position: 'absolute',
    top: (AREA_HEIGHT - layout.scrubberThumb) / 2,
    width: layout.scrubberThumb,
    height: layout.scrubberThumb,
    borderRadius: radius.pill,
  },
  times: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
});

type ScrubberProps = {
  positionSec: number;
  durationSec: number;
  onSeek: (positionSec: number) => void;
  /** Shown between the two times: the chapters button of the audio player. */
  children?: ReactNode;
};

/**
 * The seek bar of the audio player: a neutral track with an ink fill and
 * thumb, the elapsed time and the length under it. Tap or drag to seek.
 */
export const Scrubber = ({ positionSec, durationSec, onSeek, children }: ScrubberProps) => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { touch } = useAudience();
  const [trackWidth, setTrackWidth] = useState(0);
  const [dragPositionSec, setDragPositionSec] = useState<number | null>(null);
  const isKnown = durationSec > 0;

  const shownSec = dragPositionSec ?? positionSec;
  const ratio = progressRatio(shownSec, durationSec);
  const thumbLeft = clamp(ratio * trackWidth - layout.scrubberThumb / 2, 0, trackWidth - layout.scrubberThumb);
  const touchSlop = Math.max(0, (touch - AREA_HEIGHT) / 2);

  const positionAt = (event: GestureResponderEvent): number => {
    const touchRatio = trackWidth > 0 ? clamp(event.nativeEvent.locationX / trackWidth, 0, 1) : 0;
    return touchRatio * durationSec;
  };

  return (
    <View>
      <View
        style={styles.area}
        hitSlop={{ top: touchSlop, bottom: touchSlop }}
        onLayout={(event: LayoutChangeEvent) => setTrackWidth(event.nativeEvent.layout.width)}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={t('player.playbackPosition')}
        accessibilityValue={{ text: t('player.positionOfDuration', { position: spokenTime(shownSec, t), duration: spokenTime(durationSec, t) }) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) => onSeek(positionSec + (event.nativeEvent.actionName === 'increment' ? ADJUST_STEP_SEC : -ADJUST_STEP_SEC))}
        onStartShouldSetResponder={() => isKnown}
        onMoveShouldSetResponder={() => isKnown}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(event) => setDragPositionSec(positionAt(event))}
        onResponderMove={(event) => setDragPositionSec(positionAt(event))}
        onResponderRelease={(event) => {
          setDragPositionSec(null);
          onSeek(positionAt(event));
        }}
        onResponderTerminate={() => setDragPositionSec(null)}>
        {/* The track and thumb ignore touches so locationX is always measured on this view. */}
        <View pointerEvents="none" style={[styles.track, { backgroundColor: colors.surface200 }]}>
          <View style={[styles.fill, { width: `${ratio * 100}%`, backgroundColor: colors.ink }]} />
        </View>
        {isKnown && trackWidth > 0 && <View pointerEvents="none" style={[styles.thumb, { left: thumbLeft, backgroundColor: colors.ink }]} />}
      </View>
      <View style={styles.times}>
        <Text variant="caption" color="inkMuted" flex>
          {formatClock(shownSec)}
        </Text>
        {children}
        <Text variant="caption" color="inkMuted" flex align="right">
          {isKnown ? formatClock(durationSec) : '--:--'}
        </Text>
      </View>
    </View>
  );
};
