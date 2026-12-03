import type { LucideIcon } from 'lucide-react-native';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { StyleSheet, View } from 'react-native';

import { Box } from '@/components/ui/Box';
import { Divider } from '@/components/ui/Divider';
import { Icon } from '@/components/ui/Icon';
import { Tap } from '@/components/ui/Tap';
import { Text } from '@/components/ui/Text';
import { useAudience } from '@/hooks/useAudience';
import { space } from '@/theme/tokens';

const ROW_ICON = 22;

const styles = StyleSheet.create({
  // Clips the pressed background of the first and last rows to the rounded corners.
  group: { overflow: 'hidden' },
  value: { maxWidth: '45%' },
});

export type OptionRow = {
  icon: LucideIcon;
  title: string;
  /** Shown muted at the end of the row: a count, the current choice. */
  value?: string;
  onPress: () => void;
  /** A delete: drawn in the danger colour. */
  isDanger?: boolean;
  /** The row leads to another page or sheet. */
  hasChevron?: boolean;
  /** For a row that toggles something: announced as selected. */
  isSelected?: boolean;
  disabled?: boolean;
};

type OptionRowsProps = {
  items: OptionRow[];
};

/** A group of tappable rows on a neutral rounded surface, separated by hairlines. */
export const OptionRows = ({ items }: OptionRowsProps) => {
  const { touch } = useAudience();
  return (
    <Box bg="surface100" radius="lg" style={styles.group}>
      {items.map((item, index) => {
        const color = item.isDanger ? 'danger' : 'ink';
        return (
          <View key={item.title}>
            {index > 0 && <Divider inset={space[4] + ROW_ICON + space[3]} />}
            <Tap
              row
              align="center"
              gap={3}
              px={4}
              pressedBg="surface200"
              disabled={item.disabled}
              onPress={item.onPress}
              accessibilityLabel={item.value ? `${item.title}, ${item.value}` : item.title}
              accessibilityState={{ selected: item.isSelected, disabled: item.disabled }}
              style={{ minHeight: touch + space[2] }}>
              <Icon as={item.icon} size={ROW_ICON} color={color} />
              <Text flex color={color} numberOfLines={1}>
                {item.title}
              </Text>
              {!!item.value && (
                <Text variant="label" color="inkMuted" numberOfLines={1} style={styles.value}>
                  {item.value}
                </Text>
              )}
              {!!item.hasChevron && <Icon as={ChevronRight} size={20} color="inkSubtle" />}
            </Tap>
          </View>
        );
      })}
    </Box>
  );
};
