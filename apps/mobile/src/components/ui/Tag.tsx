import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { radius, space, type ColorName } from '@/theme/tokens';

import { Icon } from './Icon';
import { Text } from './Text';

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: space[1],
    paddingHorizontal: space[2],
    paddingVertical: 3,
    borderRadius: radius.sm,
  },
});

type TagTone = 'neutral' | 'sun' | 'glass';

const COLORS: Record<TagTone, { fill: ColorName; text: ColorName }> = {
  neutral: { fill: 'surface100', text: 'inkMuted' },
  // A reward or a count that matters now: "3 due today".
  sun: { fill: 'sun400', text: 'onSun' },
  // Over a picture: the "AI" badge.
  glass: { fill: 'glassFillStrong', text: 'ink' },
};

type TagProps = {
  label: string;
  tone?: TagTone;
  icon?: LucideIcon;
};

/** A small status label that is not tappable: "Audio pending", "AI", "3 due today". */
export const Tag = ({ label, tone = 'neutral', icon }: TagProps) => {
  const { colors } = useTheme();
  const palette = COLORS[tone];
  return (
    <View style={[styles.base, { backgroundColor: colors[palette.fill] }]}>
      {!!icon && <Icon as={icon} size={12} color={palette.text} />}
      <Text variant="caption" color={palette.text} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
};
