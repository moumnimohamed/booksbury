import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme, type ColorToken } from '@/theme';

import { Icon, type IconName } from './Icon';

type RoundIconButtonProps = {
  icon: IconName;
  /** Read by screen readers. Required because the button has no text. */
  label: string;
  onPress: () => void;
  /**
   * `dark` is the black circle of the Figma headers (inverted in the dark
   * theme), `light` sits on dark bars, `plain` is a quiet surface circle.
   * `ink` and `paper` keep their colors in every theme, for the reading page.
   */
  tone?: 'dark' | 'light' | 'plain' | 'ink' | 'paper';
  size?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** The 48pt round button used in every header of the Figma kit. */
export function RoundIconButton({
  icon,
  label,
  onPress,
  tone = 'dark',
  size,
  disabled = false,
  style,
}: RoundIconButtonProps) {
  const { colors, dimensions, radius } = useTheme();
  const side = size ?? dimensions.roundButton;
  const look = {
    dark: { background: colors.primary, icon: 'iconOnPrimary' },
    light: { background: colors.background, icon: 'icon' },
    plain: { background: colors.surface, icon: 'icon' },
    ink: { background: colors.readerInk, icon: 'readerWhite' },
    paper: { background: colors.readerDarkText, icon: 'readerInk' },
  } as const satisfies Record<string, { background: string; icon: ColorToken }>;
  const { background, icon: iconColor } = look[tone];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={dimensions.hitSlop / 2}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        {
          width: side,
          height: side,
          borderRadius: radius.pill,
          backgroundColor: background,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: disabled ? 0.4 : pressed ? 0.75 : 1,
        },
        style,
      ]}>
      <Icon name={icon} size={dimensions.icon.md} color={iconColor} />
    </Pressable>
  );
}
