import type { ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

type EmptyStateProps = {
  title: string;
  message?: string;
  icon?: IconName;
  /** Shows a spinner instead of the icon. */
  loading?: boolean;
  tone?: 'neutral' | 'error';
  /** Buttons shown under the message. */
  children?: ReactNode;
};

/** Used for the empty, loading and error states of every list. */
export function EmptyState({ title, message, icon, loading = false, tone = 'neutral', children }: EmptyStateProps) {
  const { colors, dimensions, radius, spacing } = useTheme();
  return (
    <View
      style={{
        padding: spacing.xl,
        borderRadius: radius.lg,
        borderWidth: dimensions.borderWidth,
        borderColor: tone === 'error' ? colors.error : colors.border,
        alignItems: 'center',
        gap: spacing.sm,
      }}>
      {loading ? (
        <ActivityIndicator color={colors.accent} />
      ) : icon ? (
        <Icon name={icon} size={dimensions.icon.lg} color={tone === 'error' ? 'error' : 'accent'} />
      ) : null}
      <AppText variant="heading" align="center">
        {title}
      </AppText>
      {message ? (
        <AppText variant="body" color="textSecondary" align="center">
          {message}
        </AppText>
      ) : null}
      {children ? <View style={{ marginTop: spacing.sm, gap: spacing.md, alignSelf: 'stretch' }}>{children}</View> : null}
    </View>
  );
}
