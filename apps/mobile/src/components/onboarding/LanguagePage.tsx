import Check from 'lucide-react-native/icons/check';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Dunkey } from '@/components/mascot/Dunkey';
import { Box } from '@/components/ui/Box';
import { Icon } from '@/components/ui/Icon';
import { Tap } from '@/components/ui/Tap';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/hooks/useTheme';
import { haptics } from '@/services/haptics/haptics';
import { useSettingsStore } from '@/store/settingsStore';
import { radius, space } from '@/theme/tokens';
import { APP_LANGUAGES, LANGUAGE_MARKS, type AppLanguage } from '@/utils/appLanguage';

import { IntroPageLayout, type OnboardingPageProps } from './IntroPageLayout';

const BADGE = 48;
const CHECK = 24;
const DUNKEY_SIZE = 96;

const styles = StyleSheet.create({
  choice: { minHeight: 72, borderWidth: 2, borderRadius: radius.lg, paddingHorizontal: space[4] },
  badge: { width: BADGE, height: BADGE, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  checkSlot: { width: CHECK },
});

/**
 * The language page of the onboarding: the language to learn. The app's texts
 * switch as soon as one is picked, and the books follow. Each language shows
 * a badge and its name in its own script, so it can be found from any other.
 */
export const LanguagePage = ({ isActive, index, progress }: OnboardingPageProps) => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const language = useSettingsStore((state) => state.language);
  const setLanguage = useSettingsStore((state) => state.setLanguage);

  const handlePick = (picked: AppLanguage): void => {
    if (picked === language) return;
    haptics.selection();
    setLanguage(picked);
  };

  return (
    <IntroPageLayout
      isActive={isActive}
      index={index}
      progress={progress}
      title={t('language.title')}
      subtitle={t('language.subtitle')}
      picture={<Dunkey mood="happy" size={DUNKEY_SIZE} />}>
      <Box gap={3} accessibilityRole="radiogroup">
        {APP_LANGUAGES.map((option) => {
          const isChosen = option === language;
          const mark = LANGUAGE_MARKS[option];
          return (
            <Tap
              key={option}
              row
              align="center"
              gap={3}
              onPress={() => handlePick(option)}
              style={[styles.choice, { borderColor: isChosen ? colors.ink : colors.line, backgroundColor: colors.surface0 }]}
              accessibilityRole="radio"
              accessibilityLabel={mark.name}
              accessibilityState={{ checked: isChosen }}>
              {/* The one yellow element of the page is the chosen language's badge. */}
              <View style={[styles.badge, { backgroundColor: isChosen ? colors.sun400 : colors.surface100 }]}>
                <Text variant="headline" color={isChosen ? 'onSun' : 'ink'}>
                  {mark.badge}
                </Text>
              </View>
              <Text variant="headline" flex>
                {mark.name}
              </Text>
              <View style={styles.checkSlot}>{isChosen && <Icon as={Check} size={CHECK} />}</View>
            </Tap>
          );
        })}
      </Box>
    </IntroPageLayout>
  );
};
