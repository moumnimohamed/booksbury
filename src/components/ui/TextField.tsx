import type { ReactNode } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

type TextFieldProps = Omit<TextInputProps, 'style' | 'placeholderTextColor'> & {
  label?: string;
  error?: string | null;
  /** Height of a multiline field, in lines of body text. */
  lines?: number;
  icon?: IconName;
  /** Control at the right end of the field, such as a clear button. */
  trailing?: ReactNode;
};

/** Pill-shaped sand field, in the style of the Home chips. */
export function TextField({ label, error, lines = 1, icon, trailing, ...input }: TextFieldProps) {
  const { colors, dimensions, radius, spacing, typography } = useTheme();
  const multiline = lines > 1;
  const body = typography.variants.bodyLarge;
  const height = multiline ? lines * body.lineHeight + spacing.md * 2 : dimensions.input.height;

  return (
    <View style={{ gap: spacing.xs }}>
      {label ? (
        <AppText variant="caption" color="textSecondary">
          {label}
        </AppText>
      ) : null}
      <View
        style={{
          minHeight: height,
          flexDirection: 'row',
          alignItems: multiline ? 'flex-start' : 'center',
          gap: spacing.sm,
          paddingHorizontal: spacing.lg,
          borderRadius: multiline ? radius.lg : radius.pill,
          borderWidth: error ? dimensions.borderWidth : 0,
          borderColor: colors.error,
          backgroundColor: colors.surface,
        }}>
        {icon ? <Icon name={icon} size={dimensions.icon.sm} color="textSecondary" /> : null}
        <TextInput
          {...input}
          multiline={multiline}
          accessibilityLabel={input.accessibilityLabel ?? label}
          placeholderTextColor={colors.textSecondary}
          selectionColor={colors.accent}
          textAlignVertical={multiline ? 'top' : 'center'}
          style={{
            flex: 1,
            height: multiline ? height : dimensions.input.height,
            paddingVertical: multiline ? spacing.md : 0,
            color: colors.textPrimary,
            fontFamily: body.fontFamily,
            fontSize: body.fontSize,
          }}
        />
        {trailing}
      </View>
      {error ? (
        <AppText variant="caption" color="error">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}
