import Svg, { Circle, Ellipse, G, Line, Path } from 'react-native-svg';

import { useAudience } from '@/hooks/useAudience';
import { mascotColors as art } from '@/theme/tokens';

export type DunkeyMood = 'chill' | 'happy' | 'cheer' | 'sleepy';

const MOOD_LABELS: Record<DunkeyMood, string> = {
  chill: 'Dunkey the donkey, relaxed',
  happy: 'Dunkey the donkey, happy',
  cheer: 'Dunkey the donkey, cheering',
  sleepy: 'Dunkey the donkey, sleepy',
};

/** Ear angle in degrees from upright. Drooped when sleepy. */
const EAR_TILT: Record<DunkeyMood, number> = { chill: 16, happy: 12, cheer: 6, sleepy: 62 };

type DunkeyProps = {
  /** One mood per moment (DESIGN.md): chill by default, happy when cards are due, cheer for milestones, sleepy after a missed day. */
  mood?: DunkeyMood;
  /** Width and height. Follows the mascot dial (96px, 136px for kids) when left out. */
  size?: number;
};

/**
 * Dunkey, a donkey in a yellow fez. A geometric placeholder that briefs an
 * illustrator, not final artwork. Its colours are fixed and do not follow
 * the theme. Dunkey is an original character.
 */
export const Dunkey = ({ mood = 'chill', size }: DunkeyProps) => {
  const { mascotSize } = useAudience();
  const side = size ?? mascotSize;
  const tilt = EAR_TILT[mood];

  return (
    <Svg width={side} height={side} viewBox="0 0 120 120" accessibilityRole="image" accessibilityLabel={MOOD_LABELS[mood]}>
      {/* Ears, behind the head. They pivot where they meet it. */}
      <G transform={`rotate(${-tilt} 42 46)`}>
        <Ellipse cx={42} cy={24} rx={9} ry={24} fill={art.coat} />
        <Ellipse cx={42} cy={26} rx={4.5} ry={16} fill={art.innerEar} />
      </G>
      <G transform={`rotate(${tilt} 78 46)`}>
        <Ellipse cx={78} cy={24} rx={9} ry={24} fill={art.coat} />
        <Ellipse cx={78} cy={26} rx={4.5} ry={16} fill={art.innerEar} />
      </G>

      <Ellipse cx={60} cy={68} rx={31} ry={36} fill={art.coat} />
      <Ellipse cx={60} cy={90} rx={25} ry={19} fill={art.muzzle} />
      <Circle cx={52} cy={87} r={2.4} fill={art.coatDark} />
      <Circle cx={68} cy={87} r={2.4} fill={art.coatDark} />

      {/* The fez, in the brand yellow, with its tassel. */}
      <Path d="M47 36 L51 17 H69 L73 36 Z" fill={art.fez} />
      <Line x1={60} y1={17} x2={75} y2={23} stroke={art.tassel} strokeWidth={2} strokeLinecap="round" />
      <Circle cx={76} cy={25} r={2.6} fill={art.tassel} />

      {mood === 'chill' && (
        <>
          {/* Half-closed eyes: the coat-coloured lid covers the top half. */}
          <Ellipse cx={47} cy={62} rx={6} ry={6} fill={art.eyeWhite} />
          <Ellipse cx={73} cy={62} rx={6} ry={6} fill={art.eyeWhite} />
          <Circle cx={48} cy={64} r={3} fill={art.eye} />
          <Circle cx={74} cy={64} r={3} fill={art.eye} />
          <Path d="M40 62 A7 7 0 0 1 54 62 Z" fill={art.coat} />
          <Path d="M66 62 A7 7 0 0 1 80 62 Z" fill={art.coat} />
          <Path d="M54 97 Q64 102 71 95" stroke={art.eye} strokeWidth={2.4} strokeLinecap="round" fill="none" />
        </>
      )}
      {mood === 'happy' && (
        <>
          <Ellipse cx={47} cy={62} rx={6} ry={6.5} fill={art.eyeWhite} />
          <Ellipse cx={73} cy={62} rx={6} ry={6.5} fill={art.eyeWhite} />
          <Circle cx={47.5} cy={62.5} r={3.4} fill={art.eye} />
          <Circle cx={73.5} cy={62.5} r={3.4} fill={art.eye} />
          <Path d="M50 95 Q60 104 70 95" stroke={art.eye} strokeWidth={2.4} strokeLinecap="round" fill="none" />
        </>
      )}
      {mood === 'cheer' && (
        <>
          <Path d="M41 64 Q47 56 53 64" stroke={art.eye} strokeWidth={2.6} strokeLinecap="round" fill="none" />
          <Path d="M67 64 Q73 56 79 64" stroke={art.eye} strokeWidth={2.6} strokeLinecap="round" fill="none" />
          <Path d="M49 94 Q60 108 71 94 Z" fill={art.eye} />
        </>
      )}
      {mood === 'sleepy' && (
        <>
          <Path d="M41 62 Q47 67 53 62" stroke={art.eye} strokeWidth={2.4} strokeLinecap="round" fill="none" />
          <Path d="M67 62 Q73 67 79 62" stroke={art.eye} strokeWidth={2.4} strokeLinecap="round" fill="none" />
          <Line x1={55} y1={98} x2={65} y2={98} stroke={art.eye} strokeWidth={2.4} strokeLinecap="round" />
        </>
      )}
    </Svg>
  );
};
