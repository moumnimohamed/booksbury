import Svg, { Path } from 'react-native-svg';

type DoodleUnderlineProps = {
  width: number;
  /** A colour token value, from `useTheme().colors`. */
  color: string;
};

/** A wavy line drawn by hand under a word: the mark of a caught word. */
export const DoodleUnderline = ({ width, color }: DoodleUnderlineProps) => (
  <Svg width={width} height={10} viewBox={`0 0 ${width} 10`} pointerEvents="none">
    <Path
      d={`M2 6 C ${width * 0.2} 2, ${width * 0.35} 9, ${width * 0.5} 5 S ${width * 0.8} 2, ${width - 2} 6`}
      stroke={color}
      strokeWidth={4}
      fill="none"
      strokeLinecap="round"
    />
  </Svg>
);
