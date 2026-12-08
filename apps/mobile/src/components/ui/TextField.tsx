import { BottomSheetTextInput, useBottomSheetInternal } from '@gorhom/bottom-sheet';
import type { LucideIcon } from 'lucide-react-native';
import type { ComponentRef, ReactNode, Ref } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { useAudience } from '@/hooks/useAudience';
import { useTheme } from '@/hooks/useTheme';
import { fontFor, radius, space, typography } from '@/theme/tokens';

import { Icon } from './Icon';
import { Text } from './Text';

const styles = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[4], borderWidth: 1 },
  multiline: { alignItems: 'flex-start', paddingVertical: space[3] },
  input: { flex: 1, padding: 0 },
  wrapper: { gap: space[1] },
});

const ARABIC = /[\u0600-\u06FF]/;

type TextFieldProps = Omit<TextInputProps, 'style' | 'ref'> & {
  /** Shown above the field and read by screen readers. */
  label?: string;
  icon?: LucideIcon;
  /** Something after the text: a clear button, a spinner. */
  trailing?: ReactNode;
  /** Fully rounded, for search fields. */
  pill?: boolean;
  /** Shown under the field in the danger colour, with a danger border. */
  errorText?: string | null;
  /** Height of a multiline field. */
  minHeight?: number;
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

type FieldInputProps = TextInputProps & {
  isInSheet: boolean;
  inputRef?: Ref<ComponentRef<typeof TextInput>>;
};

/** The sheet's input reports the keyboard to the sheet. It only works inside one, so outside the plain input is used. */
const FieldInput = ({ isInSheet, inputRef, ...props }: FieldInputProps) =>
  isInSheet ? (
    // Same native input: the library types its ref as `TextInput | undefined` where React Native 0.88 uses its instance type.
    <BottomSheetTextInput ref={inputRef as Ref<TextInput>} {...props} />
  ) : (
    <TextInput ref={inputRef} {...props} />
  );

/**
 * A neutral text field: `surface100` fill, body text, an optional label
 * above. Inside a `Sheet` it tells the sheet when the keyboard opens, so the
 * sheet rises above it.
 */
export const TextField = ({ label, icon, trailing, pill = false, errorText, minHeight = 96, multiline, value, ref, ...rest }: TextFieldProps) => {
  const { colors } = useTheme();
  const { touch } = useAudience();
  const isArabic = typeof value === 'string' && ARABIC.test(value);
  const isInSheet = useBottomSheetInternal(true) !== null;

  return (
    <View style={styles.wrapper}>
      {!!label && (
        <Text variant="label" color="inkMuted">
          {label}
        </Text>
      )}
      <View
        style={[
          styles.field,
          multiline ? [styles.multiline, { minHeight }] : { height: touch },
          {
            backgroundColor: colors.surface100,
            borderRadius: pill ? radius.pill : radius.md,
            borderColor: errorText ? colors.danger : colors.transparent,
          },
        ]}>
        {!!icon && <Icon as={icon} size={20} color="inkMuted" />}
        <FieldInput
          isInSheet={isInSheet}
          inputRef={ref}
          {...rest}
          value={value}
          multiline={multiline}
          accessibilityLabel={rest.accessibilityLabel ?? label}
          placeholderTextColor={colors.inkSubtle}
          selectionColor={colors.ink}
          textAlignVertical={multiline ? 'top' : 'center'}
          style={[
            styles.input,
            multiline && { minHeight: minHeight - space[3] * 2 },
            {
              color: colors.ink,
              fontFamily: fontFor('medium', isArabic),
              fontSize: typography.body.fontSize,
              textAlign: isArabic ? 'right' : 'left',
            },
          ]}
        />
        {trailing}
      </View>
      {!!errorText && (
        <Text variant="caption" color="danger">
          {errorText}
        </Text>
      )}
    </View>
  );
};
