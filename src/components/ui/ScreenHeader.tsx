import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';

type ScreenHeaderProps = {
  /** Shown on the left for top-level screens, centered when `left` is set. */
  title?: string;
  /** Replaces the title on the left (logo) or sits beside a centered title (back button). */
  left?: ReactNode;
  right?: ReactNode;
  centered?: boolean;
};

/**
 * Header row shared by every screen. Two layouts exist in Figma:
 * title on the left with actions on the right (Home, Explore), and a centered
 * title between a back button and an action (Book info).
 */
export function ScreenHeader({ title, left, right, centered = false }: ScreenHeaderProps) {
  const { dimensions, spacing } = useTheme();
  const titleNode = title ? (
    <AppText variant="title" numberOfLines={1} accessibilityRole="header">
      {title}
    </AppText>
  ) : null;

  return (
    <View
      style={{
        minHeight: dimensions.header.height,
        marginBottom: dimensions.header.bottomGap,
        paddingHorizontal: spacing.screen,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}>
      {centered ? (
        <>
          <View style={{ width: dimensions.icon.md }}>{left}</View>
          <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: spacing.md }}>{titleNode}</View>
          <View style={{ width: dimensions.icon.md, alignItems: 'flex-end' }}>{right}</View>
        </>
      ) : (
        <>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>{left ?? titleNode}</View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg }}>{right}</View>
        </>
      )}
    </View>
  );
}
