import { ScrollView } from 'react-native';

import { Chip } from './Chip';
import { useTheme } from '@/theme';

type OptionChipsProps<T extends string | number> = {
  options: readonly T[];
  selected: T;
  onSelect: (option: T) => void;
  format: (option: T) => string;
};

/** A row of chips to choose one value, used for speed and skip intervals. */
export function OptionChips<T extends string | number>({ options, selected, onSelect, format }: OptionChipsProps<T>) {
  const { spacing } = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      // Lets the row run to the screen edges while its parent keeps its padding.
      style={{ marginHorizontal: -spacing.screen }}
      contentContainerStyle={{
        gap: spacing.chipGap,
        paddingHorizontal: spacing.screen,
        paddingVertical: spacing.xs,
      }}>
      {options.map((option) => (
        <Chip
          key={String(option)}
          label={format(option)}
          selected={option === selected}
          onPress={() => onSelect(option)}
        />
      ))}
    </ScrollView>
  );
}
