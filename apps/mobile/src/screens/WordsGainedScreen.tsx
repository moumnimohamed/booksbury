import RotateCcw from 'lucide-react-native/icons/rotate-ccw';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet } from 'react-native';
import { toast } from 'sonner-native';

import { Dunkey } from '@/components/mascot/Dunkey';
import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Text } from '@/components/ui/Text';
import { useBottomSpace } from '@/hooks/useBottomSpace';
import { useFlashcardStore } from '@/store/flashcardStore';
import { useLearningStore } from '@/store/learningStore';
import { useSettingsStore } from '@/store/settingsStore';
import { space } from '@/theme/tokens';
import { KNOWN_AFTER, wordsGained } from '@/utils/learning';

const styles = StyleSheet.create({
  list: { gap: space[3], paddingHorizontal: space[4], paddingTop: space[2] },
});

/**
 * The words the learner knows: remembered in three sessions in a row. They
 * no longer come up in the swipe deck. "Study again" puts one back in it,
 * with its count starting over.
 */
export const WordsGainedScreen = () => {
  const { t, i18n } = useTranslation();
  const bottomSpace = useBottomSpace();
  const cards = useFlashcardStore((state) => state.cards);
  const progress = useLearningStore((state) => state.progress);
  const sendBack = useLearningStore((state) => state.sendBack);
  const translateTo = useSettingsStore((state) => state.translateTo);
  const gained = wordsGained(cards, progress);

  /** "Dec 12": the day a word was learned, written in the app language. */
  const formatDay = (epochMs: number): string => new Date(epochMs).toLocaleDateString(i18n.language, { day: 'numeric', month: 'short' });

  const handleStudyAgain = (cardId: string, text: string): void => {
    sendBack(cardId);
    toast.success(t('study.backInDeckTitle'), { description: t('study.backInDeckBody', { text: text.slice(0, 40) }) });
  };

  return (
    <Screen header={<ScreenHeader leading="back" title={t('study.wordsGainedTitle')} />} safeBottom={false}>
      <FlatList
        data={gained}
        keyExtractor={(card) => card.id}
        contentContainerStyle={[styles.list, { paddingBottom: bottomSpace + space[4] }]}
        ListHeaderComponent={gained.length > 0 ? <Text color="inkMuted">{t('study.wordsYours', { count: gained.length })}</Text> : undefined}
        ListEmptyComponent={
          <Box center gap={3} py={7} px={4}>
            <Dunkey mood="neutral" />
            <Text variant="headline" align="center">
              {t('study.noWordsGainedTitle')}
            </Text>
            <Text color="inkMuted" align="center">
              {t('study.noWordsGainedBody', { count: KNOWN_AFTER })}
            </Text>
          </Box>
        }
        renderItem={({ item }) => {
          const knownAt = progress[item.id]?.knownAt;
          const translation = item.translations?.[translateTo];
          return (
            <Card gap={3}>
              <Box gap={1}>
                <Text variant="headline" numberOfLines={3}>
                  {item.text}
                </Text>
                {!!translation && (
                  <Text color="inkMuted" numberOfLines={2}>
                    {translation}
                  </Text>
                )}
              </Box>
              <Box row align="center" justify="between" gap={3}>
                <Text variant="caption" color="inkSubtle" flex numberOfLines={1}>
                  {knownAt ? t('study.learnedOn', { date: formatDay(knownAt) }) : t('study.learned')}
                </Text>
                <Button variant="neutral" size="sm" icon={RotateCcw} label={t('study.studyAgain')} onPress={() => handleStudyAgain(item.id, item.text)} />
              </Box>
            </Card>
          );
        }}
      />
    </Screen>
  );
};
