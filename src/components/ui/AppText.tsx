import { Text, type TextProps } from 'react-native';

import { useTheme, type ColorToken, type TextVariant } from '@/theme';

export type AppTextProps = TextProps & {
  variant?: TextVariant;
  color?: ColorToken;
  align?: 'left' | 'center' | 'right';
};

/** The only text component of the app. Typography always comes from the theme. */
export function AppText({ variant = 'body', color = 'textPrimary', align, style, ...rest }: AppTextProps) {
  const { colors, typography } = useTheme();
  return (
    <Text
      {...rest}
      style={[typography.variants[variant], { color: colors[color] }, align && { textAlign: align }, style]}
    />
  );
}
