import ChevronRight from 'lucide-react-native/icons/chevron-right';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import { ScrollView, StyleSheet } from 'react-native';

import { Box } from '@/components/ui/Box';
import { Divider } from '@/components/ui/Divider';
import { Icon } from '@/components/ui/Icon';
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
          <Text color="inkMuted">Use your own key with one of these companies. Each one bills the pictures to your account with it.</Text>
        </Box>
      )}
      <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
        {CONNECTED_AI_GROUPS.map(({ group, title: groupTitle, ais }) => (
          <Box key={group} gap={2}>
            <Text variant="label" color="inkMuted" accessibilityRole="header" style={styles.groupTitle}>
              {groupTitle}
            </Text>
            <Box bg="surface100" radius="lg" style={styles.group}>
              {ais.map((ai, index) => {
                const isConnected = connectedAiIds.includes(ai.id);
                const accessibilityLabel = [ai.name, ai.company, ai.note, ai.freeCredits, isConnected ? 'Connected' : 'Not connected'].filter(Boolean).join('. ');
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
                      accessibilityHint={isConnected ? 'Opens its key, to disconnect it' : 'Opens a field for your key'}>
                      <Box flex gap={1}>
                        <Text>{ai.name}</Text>
                        <Text variant="caption" color="inkMuted">
                          {ai.company} · {ai.note}
                        </Text>
                        {!!ai.freeCredits && <Tag label={ai.freeCredits} />}
                      </Box>
                      {isConnected ? (
                        <Box row align="center" gap={1}>
                          <Icon as={CircleCheck} size={STATUS_ICON_SIZE} color="success" />
                          <Text variant="label" color="success">
                            Connected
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
            Not possible
          </Text>
          <Box bg="surface100" radius="lg" style={styles.group}>
            {NOT_CONNECTABLE.map((app, index) => (
              <Box key={app.name}>
                {index > 0 && <Divider inset={space[4]} />}
                <Box px={4} py={3} gap={1} accessible accessibilityLabel={`${app.name}. ${app.reason}`}>
                  <Text color="inkMuted">{app.name}</Text>
                  <Text variant="caption" color="inkSubtle">
                    {app.reason}
                  </Text>
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
      </ScrollView>
    </Box>
  );
};
