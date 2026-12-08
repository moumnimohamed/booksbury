import { Text as NativeText, type TextProps as NativeTextProps, type TextStyle } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { fontFor, lineHeightFor, typography, type ColorName, type TextVariant } from '@/theme/tokens';

const ARABIC = /[\u0600-\u06FF]/;

export type TextProps = NativeTextProps & {
  /** A DESIGN.md type style. `body` by default. */
  variant?: TextVariant;
  /** A colour token. `ink` by default. */
  color?: ColorName;
  align?: TextStyle['textAlign'];
  /** `flex: 1`, to take the room left in a row. */
  flex?: boolean;
};

/**
 * Text in a DESIGN.md type style: Nunito, or Baloo Bhaijaan 2 written
 * right-to-left when the text is Arabic.
 */
export const Text = ({ variant = 'body', color = 'ink', align, flex, style, children, ...rest }: TextProps) => {
  const { colors } = useTheme();
  const { fontSize, weight } = typography[variant];
  const isArabic = typeof children === 'string' && ARABIC.test(children);

  const textStyle: TextStyle = {
    fontFamily: fontFor(weight, isArabic),
    fontSize,
    lineHeight: lineHeightFor(variant, isArabic),
    color: colors[color],
    ...(isArabic && { writingDirection: 'rtl', textAlign: 'right' }),
    ...(align && { textAlign: align }),
    ...(flex && { flex: 1 }),
  };

  return (
    <NativeText {...rest} style={[textStyle, style]}>
      {children}
    </NativeText>
  );
};
