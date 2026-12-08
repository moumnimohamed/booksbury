import type { ParseKeys } from 'i18next';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { useAudience } from '@/hooks/useAudience';

import { DonkeyMascot, type DonkeyMood } from './DonkeyMascot';

export type DunkeyMood = DonkeyMood;

const MOOD_LABELS = {
  neutral: 'mascot.moodNeutral',
  happy: 'mascot.moodHappy',
  celebrate: 'mascot.moodCelebrate',
  oops: 'mascot.moodOops',
  thinking: 'mascot.moodThinking',
  sleepy: 'mascot.moodSleepy',
  sad: 'mascot.moodSad',
  grumpy: 'mascot.moodGrumpy',
} as const satisfies Record<DunkeyMood, ParseKeys>;

/**
 * Framing on the head instead of the whole 600 px cell of a mood sheet. The
 * head is about 441 px tall, centred across, its middle 279.5 px from the top.
 * The 469 px square around it keeps Dunkey the size he has always had on
 * screen. Props that stick out of it (the sleepy zzz) may draw past the box.
 */
const CELL = 600;
const HEAD_WINDOW = 469;
const HEAD_CENTRE_Y = 279.5;

const styles = StyleSheet.create({
  mascot: { position: 'absolute' },
});

type DunkeyProps = {
  /** One mood per moment (DESIGN.md). It is told to screen readers. */
  mood?: DunkeyMood;
  /** Width and height. Follows the mascot dial (96px, 136px for kids) when left out. */
  size?: number;
  /** `head` frames the head tightly, like a picture. `cell` shows the whole drawing with its props and margins at `size`. */
  framing?: 'head' | 'cell';
};

/**
 * Dunkey, the donkey: a black and white line drawing with round eyes, alive.
 * He turns his head toward the side the phone leans to and blinks now and
 * then (see `DonkeyMascot`). The same drawing in both themes, since its face
 * is filled white and stays readable on a dark surface.
 */
export const Dunkey = ({ mood = 'neutral', size, framing = 'head' }: DunkeyProps) => {
  const { t } = useTranslation();
  const { mascotSize } = useAudience();
  const side = size ?? mascotSize;
  const cellSide = framing === 'head' ? (side * CELL) / HEAD_WINDOW : side;
  const offsetX = (cellSide - side) / 2;
  const offsetY = framing === 'head' ? (HEAD_CENTRE_Y * cellSide) / CELL - side / 2 : 0;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={t(MOOD_LABELS[mood])}
      accessibilityIgnoresInvertColors
      style={{ width: side, height: side }}>
      <DonkeyMascot mood={mood} size={cellSide} style={[styles.mascot, { left: -offsetX, top: -offsetY }]} />
    </View>
  );
};
