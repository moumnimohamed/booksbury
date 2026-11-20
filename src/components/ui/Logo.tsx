import { View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';

/** Booksbury mark and wordmark from the Home header (Figma node 943:1614). */
export function Logo() {
  const { spacing } = useTheme();
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel="Booksbury"
      style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm - 1 }}>
      <Icon name="logo-book" />
      <AppText variant="title">
        Books
        <AppText variant="title" color="accent">
          bury
        </AppText>
      </AppText>
    </View>
  );
}
