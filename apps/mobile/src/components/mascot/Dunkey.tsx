import type { ParseKeys } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Image } from 'react-native';

import { useAudience } from '@/hooks/useAudience';

export type DunkeyMood = 'chill' | 'happy' | 'cheer' | 'sleepy';

const MOOD_LABELS = {
  chill: 'mascot.moodChill',
  happy: 'mascot.moodHappy',
  cheer: 'mascot.moodCheer',
  sleepy: 'mascot.moodSleepy',
} as const satisfies Record<DunkeyMood, ParseKeys>;

/** Dunkey's drawing, cut out of its white sheet by scripts/build-mascot.mjs. */
const DUNKEY_PICTURE = require('../../../assets/mascot/dunkey.png');

type DunkeyProps = {
  /** One mood per moment (DESIGN.md). The drawing has one face: the mood is told to screen readers. */
  mood?: DunkeyMood;
  /** Width and height. Follows the mascot dial (96px, 136px for kids) when left out. */
  size?: number;
};

/**
 * Dunkey, the donkey: a black and white line drawing with round eyes. The
 * same picture in both themes, since its face is filled white and stays
 * readable on a dark surface.
 */
export const Dunkey = ({ mood = 'chill', size }: DunkeyProps) => {
  const { t } = useTranslation();
  const { mascotSize } = useAudience();
  const side = size ?? mascotSize;

  return (
    <Image
      source={DUNKEY_PICTURE}
      style={{ width: side, height: side }}
      resizeMode="contain"
      accessibilityRole="image"
      accessibilityLabel={t(MOOD_LABELS[mood])}
      accessibilityIgnoresInvertColors
    />
  );
};
