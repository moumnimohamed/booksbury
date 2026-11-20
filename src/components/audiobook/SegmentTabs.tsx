import { Pressable, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { useTheme } from '@/theme';

type SegmentTabsProps<T extends string> = {
  tabs: readonly { key: T; label: string }[];
  selected: T;
  onSelect: (key: T) => void;
};

/** Underlined tabs of the book screen (Figma node 857:1586). */
export function SegmentTabs<T extends string>({ tabs, selected, onSelect }: SegmentTabsProps<T>) {
  const { colors, dimensions, spacing } = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        borderBottomWidth: dimensions.borderWidth,
        borderBottomColor: colors.border,
      }}>
      {tabs.map((tab) => {
        const active = tab.key === selected;
        return (
          <Pressable
            key={tab.key}
            onPress={() => onSelect(tab.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={{
              flex: 1,
              alignItems: 'center',
              paddingBottom: spacing.xs + dimensions.tabs.underline,
              // Overlaps the container border so the active line replaces it.
              marginBottom: -dimensions.borderWidth,
              borderBottomWidth: dimensions.tabs.underline,
              borderBottomColor: active ? colors.primary : colors.backgroundTransparent,
            }}>
            <AppText variant="bodyLarge" color={active ? 'textPrimary' : 'textSecondary'} numberOfLines={1}>
              {tab.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
