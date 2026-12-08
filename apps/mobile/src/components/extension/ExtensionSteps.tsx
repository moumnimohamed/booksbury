import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Box } from '@/components/ui/Box';
import { Text } from '@/components/ui/Text';
import { EXTENSION_STEPS } from '@/constants/extension';
import { useTheme } from '@/hooks/useTheme';
import { radius, space } from '@/theme/tokens';

const styles = StyleSheet.create({
  step: { flexDirection: 'row', gap: space[3] },
  number: { width: 28, height: 28, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  texts: { flex: 1, gap: 2 },
});

/** The three numbered steps of the Chrome extension: save a word, practise it, see its picture. */
export const ExtensionSteps = () => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <Box gap={3}>
      {EXTENSION_STEPS.map((step, index) => {
        const title = t(step.titleKey);
        const detail = t(step.detailKey);
        return (
          <View key={step.titleKey} style={styles.step} accessible accessibilityLabel={t('extension.stepLabel', { number: index + 1, title, detail })}>
            <View style={[styles.number, { backgroundColor: colors.surface100 }]}>
              <Text variant="label">{index + 1}</Text>
            </View>
            <View style={styles.texts}>
              <Text variant="label">{title}</Text>
              <Text variant="caption" color="inkMuted">
                {detail}
              </Text>
            </View>
          </View>
        );
      })}
    </Box>
  );
};
