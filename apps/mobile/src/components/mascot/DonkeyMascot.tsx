import { useEffect, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  SensorType,
  useAnimatedReaction,
  useAnimatedSensor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

/**
 * One sprite sheet per mood, made by `npm run donkey` (scripts/generate-donkey.mjs):
 * 3600 x 2400 px, 6 columns x 4 rows of 600 x 600 cells.
 *
 *   rows 0 and 1   frames 0 to 11, eyes open   (0 = fully left, 11 = fully right)
 *   rows 2 and 3   frames 0 to 11, eyes closed (used for the blink)
 */
const SHEETS = {
  neutral: require('../../../assets/mascot/moods/donkey-neutral.png'),
  happy: require('../../../assets/mascot/moods/donkey-happy.png'),
  celebrate: require('../../../assets/mascot/moods/donkey-celebrate.png'),
  oops: require('../../../assets/mascot/moods/donkey-oops.png'),
  thinking: require('../../../assets/mascot/moods/donkey-thinking.png'),
  sleepy: require('../../../assets/mascot/moods/donkey-sleepy.png'),
  sad: require('../../../assets/mascot/moods/donkey-sad.png'),
  grumpy: require('../../../assets/mascot/moods/donkey-grumpy.png'),
} as const;

export type DonkeyMood = keyof typeof SHEETS;

const FRAMES = 12;
const COLUMNS = 6;
const ROWS = 4;
/** The eyes-closed frames start two rows down. */
const BLINK_ROW_OFFSET = 2;
const G_FORCE = 9.81;
const SPRING = { damping: 20, stiffness: 140, mass: 0.6 };

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0, left: 0 },
});

type DonkeyMascotProps = {
  /** Which expression to show. */
  mood?: DonkeyMood;
  /** Width and height of one frame, in px. */
  size?: number;
  /** Sideways tilt (in degrees) at which the head is fully turned. */
  maxTilt?: number;
  /** Flip the direction if the head turns the wrong way on your setup. */
  invert?: boolean;
  /** Seconds between blinks. Set to 0 to disable. */
  blinkEvery?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * The donkey, alive: his head turns with the tilt of the phone and he blinks
 * now and then, and `mood` picks the expression. Motion sensors do not exist
 * on simulators, so the head only turns on a real device. With "Reduce motion"
 * on he looks straight ahead, does not blink and does not bounce.
 */
export const DonkeyMascot = ({ mood = 'neutral', size = 280, maxTilt = 30, invert = false, blinkEvery = 3, style }: DonkeyMascotProps) => {
  const isReducedMotion = useReducedMotion();
  const range = Math.sin((maxTilt * Math.PI) / 180);

  // A sheet takes a moment to decode the first time. The last one that has loaded stays under the new one until it is ready, so a mood swap never shows an empty frame.
  const [loadedMood, setLoadedMood] = useState<DonkeyMood | null>(null);
  const layers = loadedMood && loadedMood !== mood ? [loadedMood, mood] : [mood];

  // Gravity in the phone's own axes, in m/s². Right edge lowered gives x > 0.
  const gravity = useAnimatedSensor(SensorType.GRAVITY);

  // Head position from 0 (fully left) to 1 (fully right). The spring glides through the frames and hides sensor jitter.
  const turn = useSharedValue(0.5);
  useAnimatedReaction(
    () => {
      if (isReducedMotion) return 0.5;
      const tilt = ((invert ? -1 : 1) * gravity.sensor.get().x) / G_FORCE / range;
      return Math.min(1, Math.max(-1, tilt)) / 2 + 0.5;
    },
    (target) => {
      turn.set(withSpring(target, SPRING));
    },
  );

  // Below 0.5 the eyes are open, above they are closed.
  const blink = useSharedValue(0);
  useEffect(() => {
    if (blinkEvery <= 0 || isReducedMotion) {
      blink.set(0);
      return;
    }
    blink.set(withRepeat(withSequence(withDelay(blinkEvery * 1000, withTiming(1, { duration: 70 })), withDelay(90, withTiming(0, { duration: 70 }))), -1));
  }, [blink, blinkEvery, isReducedMotion]);

  // A small bounce when the mood changes, so the swap does not pop.
  const bounce = useSharedValue(1);
  useEffect(() => {
    if (isReducedMotion) return;
    bounce.set(withSequence(withTiming(0.92, { duration: 80 }), withSpring(1, { damping: 8, stiffness: 220 })));
  }, [bounce, mood, isReducedMotion]);
  const bounceStyle = useAnimatedStyle(() => ({ transform: [{ scale: bounce.get() }] }));

  // The sheet slides so the wanted cell sits inside the visible window.
  const sheetStyle = useAnimatedStyle(() => {
    const frame = Math.min(FRAMES - 1, Math.max(0, Math.round(turn.get() * (FRAMES - 1))));
    const column = frame % COLUMNS;
    const row = Math.floor(frame / COLUMNS) + (blink.get() > 0.5 ? BLINK_ROW_OFFSET : 0);
    return { transform: [{ translateX: -column * size }, { translateY: -row * size }] };
  });

  return (
    <Animated.View style={[{ width: size, height: size, overflow: 'hidden' }, bounceStyle, style]}>
      {layers.map((layerMood) => (
        <View key={layerMood} style={styles.layer}>
          {/* `resize` makes Android decode the sheet at its drawn size, not at 3600 x 2400 (about 35 MB). */}
          <Animated.Image
            source={SHEETS[layerMood]}
            style={[{ width: size * COLUMNS, height: size * ROWS }, sheetStyle]}
            resizeMode="stretch"
            resizeMethod="resize"
            onLoad={() => setLoadedMood(layerMood)}
          />
        </View>
      ))}
    </Animated.View>
  );
};
