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
  const { level } = useRewards();
  return (
    <View style={styles.wrapper}>
      <ProgressBar value={level.progress} tone="sun" height={14} accessibilityLabel={`${level.xpInLevel} of ${level.xpForLevel} XP to the next level`} />
      <View style={styles.numbers}>
        <Text variant="caption" color="sunText">
          {level.xpInLevel} / {level.xpForLevel} XP
        </Text>
        <Text variant="caption" color="inkSubtle">
          Level {level.level + 1} next
        </Text>
      </View>
    </View>
  );
};
