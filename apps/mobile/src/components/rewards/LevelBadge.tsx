import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useTheme } from '@/hooks/useTheme';
import { radius, space } from '@/theme/tokens';

const styles = StyleSheet.create({
  tile: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center', gap: 2, borderRadius: radius.md },
  tag: { paddingHorizontal: space[2], paddingVertical: 1, borderRadius: radius.sm },
  tagText: { fontSize: 9, lineHeight: 12, letterSpacing: 0.6 },
});

type LevelBadgeProps = {
  level: number;
};

/** A flat yellow tile with the level number and an ink LEVEL tag. */
export const LevelBadge = ({ level }: LevelBadgeProps) => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View accessible accessibilityLabel={t('rewards.level', { level })} style={[styles.tile, { backgroundColor: colors.sun400 }]}>
      <Text variant="title" color="onSun">
        {level}
      </Text>
      <View style={[styles.tag, { backgroundColor: colors.onSun }]}>
        <Text variant="caption" color="sun400" style={styles.tagText}>
          {t('rewards.levelTag')}
        </Text>
      </View>
    </View>
  );
};
