import { ActivityIndicator, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme, type ColorToken } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

type ButtonVariant = 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger';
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

const palette: Record<ButtonVariant, { background: ColorToken | null; text: ColorToken }> = {
  primary: { background: 'primary', text: 'textOnPrimary' },
  accent: { background: 'accent', text: 'textOnAccent' },
  secondary: { background: 'surface', text: 'textPrimary' },
  ghost: { background: null, text: 'textPrimary' },
  danger: { background: null, text: 'error' },
};

/** Pill button of the Figma kit (the "Next" button of the onboarding). */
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
          paddingHorizontal: compact ? spacing.lg : spacing.xl,
          borderRadius: radius.pill,
          backgroundColor: tone.background ? colors[tone.background] : undefined,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: inactive ? 0.45 : pressed ? 0.8 : 1,
        },
        fill && { flex: 1 },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator size="small" color={colors[tone.text]} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          {icon ? <Icon name={icon} size={dimensions.icon.sm} color={tone.text} /> : null}
          <AppText variant="label" color={tone.text} numberOfLines={1}>
            {label}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}
