import { openBrowserAsync } from 'expo-web-browser';
import ExternalLink from 'lucide-react-native/icons/external-link';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { toast } from 'sonner-native';

import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { EXTENSION_WEBSITE_URL } from '@/constants/extension';

import { ChromeLogo } from './ChromeLogo';
import { ExtensionSteps } from './ExtensionSteps';

const styles = StyleSheet.create({
  texts: { flex: 1, gap: 2 },
});

const BADGE_ICON = 40;

/** The Home card about the Chrome extension: how it works, and a button to its website. */
export const ExtensionCard = () => {
  const { t } = useTranslation();

  const handleOpenWebsite = (): void => {
    if (!EXTENSION_WEBSITE_URL) {
      toast(t('extension.comingSoon'));
      return;
    }
    void openBrowserAsync(EXTENSION_WEBSITE_URL);
  };

  return (
    <Card gap={4}>
      <Box row align="center" gap={3}>
        <ChromeLogo size={BADGE_ICON} />
        <View style={styles.texts}>
          <Text variant="headline" accessibilityRole="header">
            {t('extension.title')}
          </Text>
          <Text variant="label" color="inkMuted">
            {t('extension.tagline')}
          </Text>
        </View>
      </Box>
      <ExtensionSteps />
      <Button variant="ghost" full icon={ExternalLink} label={t('extension.getExtension')} onPress={handleOpenWebsite} />
    </Card>
  );
};
