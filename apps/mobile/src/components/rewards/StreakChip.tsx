import Flame from 'lucide-react-native/icons/flame';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { useRewards } from '@/hooks/useRewards';
import { useTheme } from '@/hooks/useTheme';
import { radius, space } from '@/theme/tokens';

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: space[1], height: 36, paddingHorizontal: space[3], borderRadius: radius.pill, borderWidth: 1 },
});

/**
 * Days in a row with some learning. A white chip with a yellow flame; after
 * a missed day it turns neutral with an outline flame, without blame.
 */
export const StreakChip = () => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { streak } = useRewards();

  return (
    <View
      accessible
      accessibilityLabel={streak.isBroken ? t('rewards.noStreak') : t('rewards.streak', { count: streak.days })}
      style={[styles.chip, { backgroundColor: streak.isBroken ? colors.surface100 : colors.surface0, borderColor: colors.line }]}>
      <Icon as={Flame} size={18} color={streak.days > 0 ? 'sun300' : 'inkSubtle'} filled={streak.days > 0} />
      <Text variant="label" color={streak.days > 0 ? 'ink' : 'inkMuted'}>
        {streak.days}
      </Text>
    </View>
  );
};
