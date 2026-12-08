import { useEffect } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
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
  withTiming,
} from 'react-native-reanimated';

/**
 * The sprite sheet, built by scripts/build-donkey-sheet.mjs: 1800 x 1200 px, cells of 600 x 600.
 *
 *            col 0         col 1       col 2
 *   row 0    turned left   centred     turned right    (eyes open)
 *   row 1    turned left   centred     turned right    (eyes closed)
 */
const SHEET = require('../../../assets/mascot/donkey-sheet.png');
const COLUMNS = 3;
const ROWS = 2;
const G_FORCE = 9.81;

const LEFT = 0;
const CENTRE = 1;
const RIGHT = 2;

type DonkeySpriteProps = {
  /** Width and height of one frame, in px. */
  size?: number;
  /** Sideways tilt (in degrees) at which the head turns left or right. */
  turnAt?: number;
  /** Flip the direction if the head turns the wrong way on your setup. */
  invert?: boolean;
  /** Seconds between blinks. Set to 0 to disable. */
  blinkEvery?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * The donkey, alive: he turns his head to the side the phone leans to and
 * blinks now and then. One frame of a sprite sheet shows at a time. Motion
 * sensors do not exist on simulators, so the head only turns on a real
 * device. With "Reduce motion" on he looks straight ahead and does not blink.
 */
export const DonkeySprite = ({ size = 280, turnAt = 15, invert = false, blinkEvery = 3, style }: DonkeySpriteProps) => {
  const isReducedMotion = useReducedMotion();
  const turnOn = Math.sin((turnAt * Math.PI) / 180);
  // The head returns to the centre a little later than it turned, so a hand at the limit does not make it flicker.
  const turnOff = turnOn * 0.6;

  // Gravity in the phone's own axes, in m/s². Reanimated gives the same signs on iOS and Android: right edge lowered is x > 0.
  const gravity = useAnimatedSensor(SensorType.GRAVITY);

  const column = useSharedValue(CENTRE);
  useAnimatedReaction(
    () => (isReducedMotion ? 0 : ((invert ? -1 : 1) * gravity.sensor.get().x) / G_FORCE),
    (tilt) => {
      if (tilt > turnOn) column.set(RIGHT);
      else if (tilt < -turnOn) column.set(LEFT);
      else if (Math.abs(tilt) < turnOff) column.set(CENTRE);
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

  // The sheet slides behind the window so the wanted cell shows.
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -column.get() * size }, { translateY: blink.get() > 0.5 ? -size : 0 }],
  }));

  return (
    <View style={[{ width: size, height: size, overflow: 'hidden' }, style]}>
      <Animated.Image source={SHEET} style={[{ width: size * COLUMNS, height: size * ROWS }, sheetStyle]} resizeMode="stretch" />
    </View>
  );
};
