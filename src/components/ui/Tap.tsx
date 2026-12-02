import type { ComponentRef, Ref } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import type { ColorName } from '@/theme/tokens';

import { useBoxStyle, type BoxStyleProps } from './Box';

export type TapProps = Omit<PressableProps, 'style' | 'ref'> &
  BoxStyleProps & {
    style?: StyleProp<ViewStyle>;
    /** Background while pressed. Without it the content dims instead. */
    pressedBg?: ColorName;
    ref?: Ref<ComponentRef<typeof Pressable>>;
  };

/**
 * A pressable `Box`: the same token props, plus press feedback. It announces
 * itself as a button unless another `accessibilityRole` is given.
 */
export const Tap = ({
  row,
  flex,
  wrap,
  align,
  justify,
  center,
  gap,
  p,
  px,
  py,
  pt,
  pb,
  bg,
  radius,
  border,
  shadow,
  style,
  pressedBg,
  disabled,
  accessibilityRole = 'button',
  ...rest
}: TapProps) => {
  const { colors } = useTheme();
  const boxStyle = useBoxStyle({ row, flex, wrap, align, justify, center, gap, p, px, py, pt, pb, bg, radius, border, shadow });

  return (
    <Pressable
      {...rest}
      disabled={disabled}
      accessibilityRole={accessibilityRole}
      style={({ pressed }) => [
        boxStyle,
        style,
        pressed && (pressedBg ? { backgroundColor: colors[pressedBg] } : { opacity: 0.7 }),
        !!disabled && { opacity: 0.45 },
      ]}
    />
  );
};
