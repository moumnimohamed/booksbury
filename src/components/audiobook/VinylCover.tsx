import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/theme';

import { Cover } from './Cover';

type VinylCoverProps = {
  uri: string | null;
  /** The record turns while this is true. */
  spinning: boolean;
};

/** One full turn of the record, in milliseconds. */
const TURN_MS = 9000;
const GROOVES = [0.92, 0.8, 0.66, 0.52];

/**
 * The book cover standing in front of a vinyl record, as on the Figma
 * Details frame. The record turns slowly while audio plays.
 */
export function VinylCover({ uri, spinning }: VinylCoverProps) {
  const { colors, dimensions, radius, shadows } = useTheme();
  const { record, width, aspectRatio } = dimensions.playerCover;
  const coverHeight = width / aspectRatio;
  const rotation = useSharedValue(0);

  useEffect(() => {
    if (spinning) {
      // Continues from the current angle so pausing never jumps.
      rotation.value = withRepeat(
        withTiming(rotation.value + 360, { duration: TURN_MS, easing: Easing.linear }),
        -1,
        false,
      );
    } else {
      cancelAnimation(rotation);
    }
    return () => cancelAnimation(rotation);
  }, [spinning, rotation]);

  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.value % 360}deg` }] }));

  // The record sits at the top and the cover overlaps its lower part.
  const coverTop = record * 0.27;
  const height = Math.max(record, coverTop + coverHeight);

  return (
    <View style={{ width: record, height, alignSelf: 'center' }} accessible={false}>
      <Animated.View
        style={[
          {
            position: 'absolute',
            top: 0,
            width: record,
            height: record,
            borderRadius: radius.pill,
            backgroundColor: colors.vinyl,
            alignItems: 'center',
            justifyContent: 'center',
          },
          spin,
        ]}>
        {GROOVES.map((scale) => (
          <View
            key={scale}
            style={{
              position: 'absolute',
              width: record * scale,
              height: record * scale,
              borderRadius: radius.pill,
              borderWidth: 1,
              borderColor: colors.vinylGroove,
            }}
          />
        ))}
        {/* A light streak makes the rotation visible. */}
        <View
          style={{
            position: 'absolute',
            top: record * 0.08,
            width: record * 0.04,
            height: record * 0.18,
            borderRadius: radius.pill,
            backgroundColor: colors.vinylShine,
          }}
        />
        <View style={{ width: record * 0.14, height: record * 0.14, borderRadius: radius.pill, backgroundColor: colors.accent }} />
      </Animated.View>
      <View
        style={[
          { position: 'absolute', top: coverTop, left: (record - width) / 2, width, borderRadius: radius.sm },
          shadows.cover,
        ]}>
        <Cover uri={uri} aspectRatio={aspectRatio} borderRadius={radius.sm} />
      </View>
    </View>
  );
}
