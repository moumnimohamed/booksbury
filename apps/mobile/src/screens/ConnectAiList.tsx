import ChevronRight from 'lucide-react-native/icons/chevron-right';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { Box } from '@/components/ui/Box';
import { Divider } from '@/components/ui/Divider';
import { Icon } from '@/components/ui/Icon';
import { SheetScrollView } from '@/components/ui/SheetScrollView';
import { Tag } from '@/components/ui/Tag';
import { Tap } from '@/components/ui/Tap';
import { Text } from '@/components/ui/Text';
import { useAudience } from '@/hooks/useAudience';
import { CONNECTED_AI_GROUPS, NOT_CONNECTABLE } from '@/services/cover/connectedAis';
import { useSettingsStore } from '@/store/settingsStore';
import { space } from '@/theme/tokens';

const STATUS_ICON_SIZE = 18;

const styles = StyleSheet.create({
  root: { flexShrink: 1 },
  list: { flexGrow: 0 },
  listContent: { gap: space[5], paddingHorizontal: space[4], paddingBottom: space[5] },
  groupTitle: { paddingHorizontal: space[4] },
  group: { overflow: 'hidden' },
});

type ConnectAiListProps = {
  onSelect: (aiId: string) => void;
  /** A heading above the list, when the list is the content of a sheet. */
  title?: string;
};

/**
 * Every image AI the learner can connect with their own key, by group, and
 * the famous ones that cannot be connected, with why. Content of a `Sheet`
 * or of a section: it scrolls inside a sheet.
 */
export const ConnectAiList = ({ onSelect, title }: ConnectAiListProps) => {
  const { t } = useTranslation();
  const connectedAiIds = useSettingsStore((state) => state.connectedAiIds);
  const { touch } = useAudience();
  const rowStyle = { minHeight: touch + space[2] };

  return (
    <Box style={styles.root}>
      {!!title && (
        <Box px={4} pt={1} pb={3} gap={1}>
          <Text variant="title" accessibilityRole="header">
            {title}
          </Text>
          <Text color="inkMuted">{t('ai.listIntro')}</Text>
        </Box>
      )}
      <SheetScrollView style={styles.list} contentContainerStyle={styles.listContent}>
        {CONNECTED_AI_GROUPS.map(({ group, titleKey, ais }) => (
          <Box key={group} gap={2}>
            <Text variant="label" color="inkMuted" accessibilityRole="header" style={styles.groupTitle}>
              {t(titleKey)}
            </Text>
            <Box bg="surface100" radius="lg" style={styles.group}>
              {ais.map((ai, index) => {
                const isConnected = connectedAiIds.includes(ai.id);
                const note = t(ai.noteKey);
                const freeCredits = ai.freeCreditCount ? t('ai.freeCredits', { count: ai.freeCreditCount }) : null;
                const accessibilityLabel = [ai.name, ai.company, note, freeCredits, t(isConnected ? 'ai.connected' : 'ai.notConnected')]
                  .filter(Boolean)
                  .join('. ');
                return (
                  <Box key={ai.id}>
                    {index > 0 && <Divider inset={space[4]} />}
                    <Tap
                      row
                      align="center"
                      gap={3}
                      px={4}
                      py={3}
                      pressedBg="surface200"
                      style={rowStyle}
                      onPress={() => onSelect(ai.id)}
                      accessibilityLabel={accessibilityLabel}
                      accessibilityHint={t(isConnected ? 'ai.hintConnected' : 'ai.hintNotConnected')}>
                      <Box flex gap={1}>
                        <Text>{ai.name}</Text>
                        <Text variant="caption" color="inkMuted">
                          {ai.company} · {note}
                        </Text>
                        {!!freeCredits && <Tag label={freeCredits} />}
                      </Box>
                      {isConnected ? (
                        <Box row align="center" gap={1}>
                          <Icon as={CircleCheck} size={STATUS_ICON_SIZE} color="success" />
                          <Text variant="label" color="success">
                            {t('ai.connected')}
                          </Text>
                        </Box>
                      ) : (
                        <Icon as={ChevronRight} size={20} color="inkSubtle" />
                      )}
                    </Tap>
                  </Box>
                );
              })}
            </Box>
          </Box>
        ))}

        <Box gap={2}>
          <Text variant="label" color="inkMuted" accessibilityRole="header" style={styles.groupTitle}>
            {t('ai.notPossible')}
          </Text>
          <Box bg="surface100" radius="lg" style={styles.group}>
            {NOT_CONNECTABLE.map((app, index) => (
              <Box key={app.name}>
                {index > 0 && <Divider inset={space[4]} />}
                <Box px={4} py={3} gap={1} accessible accessibilityLabel={`${app.name}. ${t(app.reasonKey)}`}>
                  <Text color="inkMuted">{app.name}</Text>
                  <Text variant="caption" color="inkSubtle">
                    {t(app.reasonKey)}
                  </Text>
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
      </SheetScrollView>
    </Box>
  );
};
