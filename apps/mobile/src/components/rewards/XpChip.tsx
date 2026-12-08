import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';
import Animated, { FadeInDown, FadeOutUp } from 'react-native-reanimated';

import { Text } from '@/components/ui/Text';
import { useTheme } from '@/hooks/useTheme';
import { radius, space } from '@/theme/tokens';

const styles = StyleSheet.create({
  chip: { alignSelf: 'center', paddingHorizontal: space[3], paddingVertical: space[1], borderRadius: radius.pill },
});

type XpChipProps = {
  amount: number;
};

/**
 * The "+10 XP" chip that floats up after a reward. Mount it with a new `key`
 * for each reward and unmount it after a second: celebrations stay short.
 */
export const XpChip = ({ amount }: XpChipProps) => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <Animated.View
      entering={FadeInDown.duration(220)}
      exiting={FadeOutUp.duration(260)}
      accessibilityLiveRegion="polite"
      style={[styles.chip, { backgroundColor: colors.sun400 }]}>
      <Text variant="label" color="onSun">
        {t('rewards.xpGained', { amount })}
      </Text>
    </Animated.View>
  );
};
