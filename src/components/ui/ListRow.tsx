import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { useTheme, type ColorToken } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

type ListRowProps = {
  title: string;
  /** Current value shown on the right, such as "1.25x". */
  value?: string;
  icon?: IconName;
  onPress?: () => void;
  /** Replaces the chevron, for example with a switch. */
  trailing?: ReactNode;
  tone?: 'default' | 'danger';
  disabled?: boolean;
};

/** One row of a settings-style list: icon, title, value and a chevron. */
export function ListRow({ title, value, icon, onPress, trailing, tone = 'default', disabled = false }: ListRowProps) {
  const { dimensions, spacing } = useTheme();
  const color: ColorToken = tone === 'danger' ? 'error' : 'textPrimary';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || !onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={value ? `${title}, ${value}` : title}
      style={({ pressed }) => ({
        minHeight: dimensions.listRow.minHeight,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        paddingHorizontal: spacing.lg,
        opacity: disabled ? 0.45 : pressed ? 0.6 : 1,
      })}>
      {icon ? <Icon name={icon} size={dimensions.icon.sm} color={tone === 'danger' ? 'error' : 'icon'} /> : null}
      <AppText variant="bodyLarge" color={color} numberOfLines={1} style={{ flex: 1 }}>
        {title}
      </AppText>
      {value ? (
        <AppText variant="body" color="textSecondary" numberOfLines={1}>
          {value}
        </AppText>
      ) : null}
      {trailing ?? (onPress && tone !== 'danger' ? <Icon name="chevron-right" size={dimensions.icon.sm} color="textSecondary" /> : null)}
    </Pressable>
  );
}

type ListGroupProps = {
  title?: string;
  children: ReactNode;
};

/** Rounded sand card holding a few rows, with an optional small title above. */
export function ListGroup({ title, children }: ListGroupProps) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      {title ? (
        <AppText variant="caption" color="textSecondary" style={{ paddingHorizontal: spacing.lg }}>
          {title}
        </AppText>
      ) : null}
      <View style={{ borderRadius: radius.lg, backgroundColor: colors.surface, overflow: 'hidden' }}>{children}</View>
    </View>
  );
}
