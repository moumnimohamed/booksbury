import { ActivityIndicator, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme, type ColorToken } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

type ButtonVariant = 'primary' | 'accent' | 'outline' | 'danger';
type ButtonSize = 'regular' | 'compact';

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  /** Stretches the button to share the row equally with its siblings. */
  fill?: boolean;
  style?: StyleProp<ViewStyle>;
};

const palette: Record<ButtonVariant, { background: ColorToken | null; text: ColorToken; border: ColorToken | null }> = {
  primary: { background: 'primary', text: 'textOnPrimary', border: null },
  accent: { background: 'accent', text: 'textOnAccent', border: null },
  outline: { background: null, text: 'textPrimary', border: 'border' },
  danger: { background: null, text: 'error', border: 'error' },
};

/** Figma buttons: 46pt high (book screen) and 74 by 28pt compact (cards). */
export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'regular',
  icon,
  loading = false,
  disabled = false,
  fill = false,
  style,
}: ButtonProps) {
  const { colors, dimensions, radius, spacing } = useTheme();
  const tone = palette[variant];
  const compact = size === 'compact';
  const inactive = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [
        {
          height: compact ? dimensions.button.compactHeight : dimensions.button.height,
          minWidth: compact ? dimensions.button.compactWidth : undefined,
          paddingHorizontal: compact ? spacing.md : spacing.lg,
          borderRadius: radius.xs,
          backgroundColor: tone.background ? colors[tone.background] : undefined,
          borderWidth: tone.border ? dimensions.borderWidth : 0,
          borderColor: tone.border ? colors[tone.border] : undefined,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: inactive ? 0.5 : pressed ? 0.8 : 1,
        },
        fill && { flex: 1 },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator size="small" color={colors[tone.text]} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          {icon ? <Icon name={icon} size={dimensions.icon.sm} color={tone.text} /> : null}
          <AppText variant="body" color={tone.text} numberOfLines={1}>
            {label}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}
