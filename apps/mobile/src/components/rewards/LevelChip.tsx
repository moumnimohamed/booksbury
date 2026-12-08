import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useRewards } from '@/hooks/useRewards';
import { useTheme } from '@/hooks/useTheme';
import { radius, space } from '@/theme/tokens';

const styles = StyleSheet.create({
  chip: { justifyContent: 'center', height: 36, paddingHorizontal: space[3], borderRadius: radius.pill },
});

/** The learner's level as a quiet neutral chip, next to the streak on Home. */
export const LevelChip = () => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { level } = useRewards();
  return (
    <View
      accessible
      accessibilityLabel={t('rewards.levelWithTitle', { level: level.level, title: t(level.titleKey) })}
      style={[styles.chip, { backgroundColor: colors.surface100 }]}>
      <Text variant="label">{t('rewards.level', { level: level.level })}</Text>
    </View>
  );
};
