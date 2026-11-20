import { View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { useTheme } from '@/theme';

type StatBoxProps = {
  label: string;
  value: string;
};

/** Outlined figure box of the book screen (Figma node 857:1571). */
export function StatBox({ label, value }: StatBoxProps) {
  const { colors, dimensions, radius, spacing } = useTheme();
  return (
    <View
      style={{
        flex: 1,
        height: dimensions.statBox.height,
        borderRadius: radius.lg,
        borderWidth: dimensions.borderWidth,
        borderColor: colors.border,
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.xs,
        paddingHorizontal: spacing.xs,
      }}>
      <AppText variant="bodyLarge" color="textSecondary" numberOfLines={1}>
        {label}
      </AppText>
      <AppText variant="bodyLarge" numberOfLines={1}>
        {value}
      </AppText>
    </View>
  );
}
