import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ProgressBar } from '@/components/ui/ProgressBar';
import { Text } from '@/components/ui/Text';
import { useRewards } from '@/hooks/useRewards';
import { space } from '@/theme/tokens';

const styles = StyleSheet.create({
  wrapper: { gap: space[1] },
  numbers: { flexDirection: 'row', justifyContent: 'space-between' },
});

/** XP earned inside the current level: the one yellow progress bar of the app. */
export const XpBar = () => {
  const { t } = useTranslation();
  const { level } = useRewards();
  const xp = { earned: level.xpInLevel, needed: level.xpForLevel };
  return (
    <View style={styles.wrapper}>
      <ProgressBar value={level.progress} tone="sun" height={14} accessibilityLabel={t('rewards.xpToNextLevel', xp)} />
      <View style={styles.numbers}>
        <Text variant="caption" color="sunText">
          {t('rewards.xpProgress', xp)}
        </Text>
        <Text variant="caption" color="inkSubtle">
          {t('rewards.nextLevel', { level: level.level + 1 })}
        </Text>
      </View>
    </View>
  );
};
