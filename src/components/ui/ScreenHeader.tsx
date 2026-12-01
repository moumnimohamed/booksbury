import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';

type ScreenHeaderProps = {
  /** Large serif title on the left for tab screens, small centered label otherwise. */
  title?: string;
  /** Usually a back button. When set, the title is centered between `left` and `right`. */
  left?: ReactNode;
  right?: ReactNode;
  /** Replaces the centered title, for example with a button. */
  center?: ReactNode;
};

/**
 * Header row. Tab screens show a large title with an optional action on the
 * right. Pushed screens show 48pt round buttons around a small centered title,
 * as on the Figma Details and Text frames.
 */
export function ScreenHeader({ title, left, right, center }: ScreenHeaderProps) {
  const { dimensions, spacing } = useTheme();
  const centered = left !== undefined;

  return (
    <View
      style={{
        minHeight: dimensions.header.height,
        marginBottom: dimensions.header.bottomGap,
        paddingHorizontal: spacing.screen,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.md,
      }}>
      {centered ? (
        <>
          <View style={{ width: dimensions.roundButton }}>{left}</View>
          <View style={{ flex: 1, alignItems: 'center' }}>
            {center ?? (title ? (
              <AppText variant="label" numberOfLines={1} accessibilityRole="header">
                {title}
              </AppText>
            ) : null)}
          </View>
          <View style={{ width: dimensions.roundButton, alignItems: 'flex-end' }}>{right}</View>
        </>
      ) : (
        <>
          <AppText variant="title" numberOfLines={1} accessibilityRole="header" style={{ flex: 1 }}>
            {title}
          </AppText>
          {right}
        </>
      )}
    </View>
  );
}
