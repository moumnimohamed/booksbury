import { useId } from 'react';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { chromeLogoColors } from '@/theme/tokens';

type ChromeLogoProps = { size: number };

/**
 * The official Chrome logo, drawn from its public-domain SVG on Wikimedia
 * Commons. It is a Google trademark: use it only to say the extension runs in
 * Chrome, never as Dunkey's own mark.
 */
export const ChromeLogo = ({ size }: ChromeLogoProps) => {
  // Gradient ids are global on web, so each logo on a screen gets its own.
  const id = useId();
  const red = `${id}-red`;
  const yellow = `${id}-yellow`;
  const green = `${id}-green`;
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" accessibilityRole="image" accessibilityLabel="Chrome">
      <Defs>
        <LinearGradient id={red} x1={3.2173} y1={15} x2={44.7812} y2={15} gradientUnits="userSpaceOnUse">
          <Stop offset={0} stopColor={chromeLogoColors.redStart} />
          <Stop offset={1} stopColor={chromeLogoColors.redEnd} />
        </LinearGradient>
        <LinearGradient id={yellow} x1={20.7219} y1={47.6791} x2={41.5039} y2={11.6837} gradientUnits="userSpaceOnUse">
          <Stop offset={0} stopColor={chromeLogoColors.yellowStart} />
          <Stop offset={1} stopColor={chromeLogoColors.yellowEnd} />
        </LinearGradient>
        <LinearGradient id={green} x1={26.5981} y1={46.5015} x2={5.8161} y2={10.506} gradientUnits="userSpaceOnUse">
          <Stop offset={0} stopColor={chromeLogoColors.greenStart} />
          <Stop offset={1} stopColor={chromeLogoColors.greenEnd} />
        </LinearGradient>
      </Defs>
      <Circle cx={24} cy={23.9947} r={12} fill={chromeLogoColors.ring} />
      <Path d="M24,12H44.7812a23.9939,23.9939,0,0,0-41.5639.0029L13.6079,30l.0093-.0024A11.9852,11.9852,0,0,1,24,12Z" fill={`url(#${red})`} />
      <Circle cx={24} cy={24} r={9.5} fill={chromeLogoColors.blue} />
      <Path
        d="M34.3913,30.0029,24.0007,48A23.994,23.994,0,0,0,44.78,12.0031H23.9989l-.0025.0093A11.985,11.985,0,0,1,34.3913,30.0029Z"
        fill={`url(#${yellow})`}
      />
      <Path
        d="M13.6086,30.0031,3.218,12.006A23.994,23.994,0,0,0,24.0025,48L34.3931,30.0029l-.0067-.0068a11.9852,11.9852,0,0,1-20.7778.007Z"
        fill={`url(#${green})`}
      />
    </Svg>
  );
};
