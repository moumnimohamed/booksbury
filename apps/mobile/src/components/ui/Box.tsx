import type { ComponentRef, Ref } from 'react';
import { View, type ViewProps, type ViewStyle } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { radius as radii, space, type ColorName, type Radius, type ShadowName, type Space } from '@/theme/tokens';

/** React Native style types are read-only: the style is filled in step by step, then returned as a ViewStyle. */
type Draft<T> = { -readonly [Key in keyof T]: T[Key] };

const ALIGN: Record<NonNullable<BoxStyleProps['align']>, ViewStyle['alignItems']> = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  stretch: 'stretch',
  baseline: 'baseline',
};

const JUSTIFY: Record<NonNullable<BoxStyleProps['justify']>, ViewStyle['justifyContent']> = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  between: 'space-between',
  around: 'space-around',
};

/** Layout and surface props shared by `Box` and `Tap`. Values are DESIGN.md tokens. */
export type BoxStyleProps = {
  /** Lays children out in a row. A column by default. */
  row?: boolean;
  /** `true` is `flex: 1`. */
  flex?: boolean | number;
  wrap?: boolean;
  align?: 'start' | 'center' | 'end' | 'stretch' | 'baseline';
  justify?: 'start' | 'center' | 'end' | 'between' | 'around';
  /** Centers children on both axes. */
  center?: boolean;
  gap?: Space;
  p?: Space;
  px?: Space;
  py?: Space;
  pt?: Space;
  pb?: Space;
  bg?: ColorName;
  radius?: Radius;
  /** `true` is a 1px `line` border. A color name picks another token. */
  border?: boolean | ColorName;
  shadow?: ShadowName;
};

/** The style of the token props, for `Box`, `Tap` and anything built like them. */
export const useBoxStyle = ({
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
}: BoxStyleProps): ViewStyle => {
  const { colors, shadows } = useTheme();
  const style: Draft<ViewStyle> = {};
  if (row) style.flexDirection = 'row';
  if (flex !== undefined && flex !== false) style.flex = flex === true ? 1 : flex;
  if (wrap) style.flexWrap = 'wrap';
  if (center) {
    style.alignItems = 'center';
    style.justifyContent = 'center';
  }
  if (align) style.alignItems = ALIGN[align];
  if (justify) style.justifyContent = JUSTIFY[justify];
  if (gap !== undefined) style.gap = space[gap];
  if (p !== undefined) style.padding = space[p];
  if (px !== undefined) style.paddingHorizontal = space[px];
  if (py !== undefined) style.paddingVertical = space[py];
  if (pt !== undefined) style.paddingTop = space[pt];
  if (pb !== undefined) style.paddingBottom = space[pb];
  if (bg) style.backgroundColor = colors[bg];
  if (radius) style.borderRadius = radii[radius];
  if (border) {
    style.borderWidth = 1;
    style.borderColor = colors[border === true ? 'line' : border];
  }
  if (shadow) style.boxShadow = shadows[shadow];
  return style;
};

export type BoxProps = Omit<ViewProps, 'ref'> & BoxStyleProps & { ref?: Ref<ComponentRef<typeof View>> };

/**
 * A View whose layout and surface come from DESIGN.md tokens:
 * `<Box row gap={3} p={4} bg="surface100" radius="lg" border>`.
 * Anything the props do not cover goes in `style`.
 */
export const Box = ({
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
  ...rest
}: BoxProps) => {
  const boxStyle = useBoxStyle({ row, flex, wrap, align, justify, center, gap, p, px, py, pt, pb, bg, radius, border, shadow });
  return <View {...rest} style={[boxStyle, style]} />;
};
