import RotateCcw from 'lucide-react-native/icons/rotate-ccw';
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
  const bottomSpace = useBottomSpace();
  const cards = useFlashcardStore((state) => state.cards);
  const progress = useLearningStore((state) => state.progress);
  const sendBack = useLearningStore((state) => state.sendBack);
  const translateTo = useSettingsStore((state) => state.translateTo);
  const gained = wordsGained(cards, progress);

  /** "12 Dec": the day a word was learned. */
  const formatDay = (epochMs: number): string => new Date(epochMs).toLocaleDateString('en', { day: 'numeric', month: 'short' });

  const handleStudyAgain = (cardId: string, text: string): void => {
    sendBack(cardId);
    toast.success('Back in your deck', { description: `"${text.slice(0, 40)}" comes up in your next session.` });
  };

  return (
    <Screen header={<ScreenHeader leading="back" title="Words gained" />} safeBottom={false}>
      <FlatList
        data={gained}
        keyExtractor={(card) => card.id}
        contentContainerStyle={[styles.list, { paddingBottom: bottomSpace + space[4] }]}
        ListHeaderComponent={
          gained.length > 0 ? (
            <Text color="inkMuted">{gained.length === 1 ? '1 word is yours.' : `${gained.length} words are yours.`}</Text>
          ) : undefined
        }
        ListEmptyComponent={
          <Box center gap={3} py={7} px={4}>
            <Dunkey mood="chill" />
            <Text variant="headline" align="center">
              No words gained yet
            </Text>
            <Text color="inkMuted" align="center">
              {`Swipe a card right in ${KNOWN_AFTER} sessions in a row and it lands here.`}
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
                  {knownAt ? `Learned ${formatDay(knownAt)}` : 'Learned'}
                </Text>
                <Button variant="neutral" size="sm" icon={RotateCcw} label="Study again" onPress={() => handleStudyAgain(item.id, item.text)} />
              </Box>
            </Card>
          );
        }}
      />
    </Screen>
  );
};
