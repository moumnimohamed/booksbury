import type { ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useTheme, type ColorToken } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

type EmptyStateProps = {
  title: string;
  message?: string;
  icon?: IconName;
  /** Shows a spinner instead of the icon. */
  loading?: boolean;
  tone?: 'neutral' | 'error';
  /** Drawn on a reading page, whose color does not follow the app theme. */
  onPage?: 'light' | 'dark';
  /** One action, shown under the message. */
  children?: ReactNode;
};

/** Quiet empty, loading and error state: an icon, one line and at most one action. */
export function EmptyState({ title, message, icon, loading = false, tone = 'neutral', onPage, children }: EmptyStateProps) {
  const { colors, dimensions, radius, spacing } = useTheme();
  const titleColor: ColorToken = onPage === 'dark' ? 'readerDarkText' : onPage === 'light' ? 'readerInk' : 'textPrimary';
  const messageColor: ColorToken = onPage === 'dark' ? 'readerMutedOnDark' : onPage === 'light' ? 'readerMuted' : 'textSecondary';
  return (
    <View style={{ paddingVertical: spacing.xxl, paddingHorizontal: spacing.xl, alignItems: 'center', gap: spacing.sm }}>
      {loading ? (
        <ActivityIndicator color={colors[titleColor]} />
      ) : icon ? (
        <View
          style={{
            width: dimensions.roundButton + spacing.md,
            height: dimensions.roundButton + spacing.md,
            borderRadius: radius.pill,
            backgroundColor: colors.surface,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: spacing.xs,
          }}>
          <Icon name={icon} color={tone === 'error' ? 'error' : 'icon'} />
        </View>
      ) : null}
      <AppText variant="heading" align="center" color={titleColor}>
        {title}
      </AppText>
      {message ? (
        <AppText variant="body" color={messageColor} align="center">
          {message}
        </AppText>
      ) : null}
      {children ? <View style={{ marginTop: spacing.md, gap: spacing.sm, alignItems: 'center' }}>{children}</View> : null}
    </View>
  );
}
