import { TextInput, View, type TextInputProps } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';

type TextFieldProps = Omit<TextInputProps, 'style' | 'placeholderTextColor'> & {
  label?: string;
  error?: string | null;
  /** Height of a multiline field, in lines of body text. */
  lines?: number;
};

/** Bordered input built from the stat box style of the book screen. */
export function TextField({ label, error, lines = 1, ...input }: TextFieldProps) {
  const { colors, dimensions, radius, spacing, typography } = useTheme();
  const multiline = lines > 1;
  const body = typography.variants.bodyLarge;

  return (
    <View style={{ gap: spacing.xs }}>
      {label ? (
        <AppText variant="caption" color="textSecondary">
          {label}
        </AppText>
      ) : null}
      <TextInput
        {...input}
        multiline={multiline}
        accessibilityLabel={input.accessibilityLabel ?? label}
        placeholderTextColor={colors.textSecondary}
        selectionColor={colors.accent}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={{
          minHeight: multiline ? lines * body.lineHeight + spacing.md * 2 : dimensions.input.height,
          maxHeight: multiline ? lines * body.lineHeight + spacing.md * 2 : undefined,
          paddingHorizontal: spacing.md,
          paddingVertical: multiline ? spacing.md : 0,
          borderRadius: radius.lg,
          borderWidth: dimensions.borderWidth,
          borderColor: error ? colors.error : colors.border,
          backgroundColor: colors.background,
          color: colors.textPrimary,
          fontFamily: body.fontFamily,
          fontSize: body.fontSize,
          letterSpacing: body.letterSpacing,
        }}
      />
      {error ? (
        <AppText variant="caption" color="error">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}
