import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronUp from 'lucide-react-native/icons/chevron-up';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { Divider } from '@/components/ui/Divider';
import { IconButton } from '@/components/ui/IconButton';
import { SheetScrollView } from '@/components/ui/SheetScrollView';
import { Text } from '@/components/ui/Text';
import { IMAGE_PROVIDERS, type ImageProvider } from '@/services/cover/imageProviders';
import { useImageAttemptStore, type ImageAttempt } from '@/store/imageAttemptStore';
import { useSettingsStore } from '@/store/settingsStore';
import { space } from '@/theme/tokens';
import { moveAmongShown, orderByIds } from '@/utils/imageProviderChain';

const ARROW_SIZE = 40;
const POSITION_WIDTH = 20;

const styles = StyleSheet.create({
  root: { flexShrink: 1 },
  list: { flexGrow: 0 },
  listContent: { paddingBottom: space[5] },
  group: { overflow: 'hidden', marginHorizontal: space[4] },
  position: { width: POSITION_WIDTH },
});

/**
 * Profile > AI order: the image AIs in the order the app tries them for a
 * picture. Arrows move one AI up or down. The order is saved as soon as it
 * changes, and the next picture follows it.
 */
export const ImageProviderOrderSheet = () => {
  const { t } = useTranslation();
  const savedOrder = useSettingsStore((state) => state.imageProviderOrder);
  const setImageProviderOrder = useSettingsStore((state) => state.setImageProviderOrder);
  const connectedAiIds = useSettingsStore((state) => state.connectedAiIds);
  const isKidsMode = useSettingsStore((state) => state.kidsMode);
  const lastAttempts = useImageAttemptStore((state) => state.lastAttempts);
  const [isUnconnectedShown, setIsUnconnectedShown] = useState(false);

  /** "Last try: painted" or "Last try: its free allowance is used up", so a skipped first choice is explained. */
  const lastTryLine = (attempt: ImageAttempt | undefined): string | null => {
    if (!attempt) return null;
    if (attempt.isPainted) return t('ai.lastTryPainted');
    const reason = attempt.message.replace(/\.$/, '');
    return t('ai.lastTryFailed', { reason: `${reason.charAt(0).toLowerCase()}${reason.slice(1)}` });
  };

  const providers = orderByIds(IMAGE_PROVIDERS, savedOrder);
  const isDefaultOrder = providers.every((provider, index) => provider === IMAGE_PROVIDERS[index]);
  /** A paid AI the learner has not connected: hidden by default, so the order of the usable ones stays readable. */
  const isUnconnected = (provider: ImageProvider): boolean => !!provider.isAvailable && !connectedAiIds.includes(provider.id);
  const isShown = (provider: ImageProvider): boolean => isUnconnectedShown || !isUnconnected(provider);
  const shownProviders = providers.filter(isShown);
  const unconnectedCount = providers.filter(isUnconnected).length;

  const handleMove = (shownIndex: number, step: number): void => {
    setImageProviderOrder(moveAmongShown(providers, isShown, shownIndex, step).map((provider) => provider.id));
  };
  const handleReset = (): void => setImageProviderOrder([]);
  const handleToggleUnconnected = (): void => setIsUnconnectedShown((isShownNow) => !isShownNow);

  /** Why an AI will be skipped right now, or `null` when it is used. */
  const skipReason = (provider: ImageProvider): string | null => {
    if (provider.isAvailable && !connectedAiIds.includes(provider.id)) return t('ai.skipNotConnected');
    if (isKidsMode && !provider.hasSafeFilter) return t('ai.skipNoSafeFilter');
    return null;
  };

  return (
    <Box style={styles.root}>
      <Box px={4} pt={1} pb={3} gap={1}>
        <Text variant="title" accessibilityRole="header">
          {t('profile.aiOrder')}
        </Text>
        <Text color="inkMuted">{t('ai.orderIntro')}</Text>
      </Box>
      <SheetScrollView style={styles.list} contentContainerStyle={styles.listContent}>
        <Box bg="surface100" radius="lg" style={styles.group}>
          {shownProviders.map((provider, index) => {
            const reason = skipReason(provider);
            return (
              <Box key={provider.id}>
                {index > 0 && <Divider inset={space[4] + POSITION_WIDTH + space[3]} />}
                <Box row align="center" gap={3} px={4} py={3} accessible={false}>
                  <Text variant="label" color="inkMuted" style={styles.position}>
                    {index + 1}
                  </Text>
                  <Box flex gap={1}>
                    <Text color={reason ? 'inkMuted' : 'ink'}>{provider.name}</Text>
                    <Text variant="caption" color="inkMuted">
                      {reason ?? t(provider.noteKey)}
                    </Text>
                    {!!lastTryLine(lastAttempts[provider.id]) && (
                      <Text variant="caption" color={lastAttempts[provider.id]?.isPainted ? 'success' : 'inkSubtle'}>
                        {lastTryLine(lastAttempts[provider.id])}
                      </Text>
                    )}
                  </Box>
                  <IconButton
                    icon={ChevronUp}
                    variant="outline"
                    size={ARROW_SIZE}
                    disabled={index === 0}
                    accessibilityLabel={t('ai.moveUp', { name: provider.name, position: index + 1 })}
                    onPress={() => handleMove(index, -1)}
                  />
                  <IconButton
                    icon={ChevronDown}
                    variant="outline"
                    size={ARROW_SIZE}
                    disabled={index === shownProviders.length - 1}
                    accessibilityLabel={t('ai.moveDown', { name: provider.name, position: index + 1 })}
                    onPress={() => handleMove(index, 1)}
                  />
                </Box>
              </Box>
            );
          })}
        </Box>
        {unconnectedCount > 0 && (
          <Box px={4} pt={4}>
            <Button
              variant="neutral"
              full
              label={isUnconnectedShown ? t('ai.hideUnconnected') : t('ai.showUnconnected', { number: unconnectedCount })}
              onPress={handleToggleUnconnected}
            />
          </Box>
        )}
        {!isDefaultOrder && (
          <Box px={4} pt={4}>
            <Button variant="ghost" full label={t('ai.resetOrder')} onPress={handleReset} />
          </Box>
        )}
      </SheetScrollView>
    </Box>
  );
};
