import { openBrowserAsync } from 'expo-web-browser';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import ExternalLink from 'lucide-react-native/icons/external-link';
import Info from 'lucide-react-native/icons/info';
import KeyRound from 'lucide-react-native/icons/key-round';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { toast } from 'sonner-native';

import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Tag } from '@/components/ui/Tag';
import { Tap } from '@/components/ui/Tap';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { connectedAiById, removeAiKey, saveAiKey } from '@/services/cover/connectedAis';
import { useSettingsStore } from '@/store/settingsStore';
import { space } from '@/theme/tokens';

const styles = StyleSheet.create({
  root: { flexShrink: 1 },
  scroll: { flexGrow: 0 },
  content: { gap: space[4], paddingHorizontal: space[4], paddingTop: space[1], paddingBottom: space[4] },
  link: { textDecorationLine: 'underline' },
});

type ConnectAiFormProps = {
  aiId: string;
  /** Called once the AI is connected or disconnected. */
  onDone: () => void;
};

/**
 * Connects one image AI with the learner's own key: a link to the company's
 * keys page, the key field, then a check with the company before the key is
 * kept in the phone's secure storage. Once connected: the status and a
 * Disconnect button. Content of a `Sheet` or of a section.
 */
export const ConnectAiForm = ({ aiId, onDone }: ConnectAiFormProps) => {
  const isAiConnected = useSettingsStore((state) => state.connectedAiIds.includes(aiId));
  const setAiConnected = useSettingsStore((state) => state.setAiConnected);
  const [keyDraft, setKeyDraft] = useState('');
  const [isCheckingKey, setIsCheckingKey] = useState(false);

  const ai = connectedAiById(aiId);
  if (!ai) return null;

  const keysHost = ai.keysPage.replace(/^https?:\/\//, '').split('/')[0];
  const privacyLine = `When ${ai.name} paints, the card text or the book title and author are sent to ${ai.company}.`;

  const handleOpenKeysPage = (): void => void openBrowserAsync(ai.keysPage);

  const handleConnect = async (): Promise<void> => {
    const key = keyDraft.trim();
    if (!key) return;
    setIsCheckingKey(true);
    const check = await ai.verifyKey(key);
    setIsCheckingKey(false);

    if (check === 'refused') {
      toast.error('Key refused', { description: `${ai.company} did not accept this key. Copy it again from your account.` });
      return;
    }
    if (check === 'unreachable') {
      toast.error(`${ai.company} could not be reached`, { description: 'Check your connection and try again.' });
      return;
    }

    try {
      await saveAiKey(ai.id, key);
    } catch {
      toast.error('Key not saved', { description: 'The key could not be stored on this phone.' });
      return;
    }
    setAiConnected(ai.id, true);
    toast.success(`${ai.name} connected`, { description: 'It now paints first. You can change this in Profile > AI order.' });
    onDone();
  };

  const handleDisconnect = async (): Promise<void> => {
    await removeAiKey(ai.id);
    setAiConnected(ai.id, false);
    toast.success(`${ai.name} disconnected`, { description: 'Your key was removed from this phone.' });
    onDone();
  };

  return (
    <Box style={styles.root}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Box gap={1}>
          <Text variant="title" accessibilityRole="header">
            {ai.name}
          </Text>
          <Text variant="label" color="inkMuted">
            {ai.company}
          </Text>
        </Box>
        <Text color="inkMuted">
          Use {ai.name} for pictures, with your own {ai.company} key. {ai.note}
        </Text>
        {!!ai.freeCredits && <Tag label={ai.freeCredits} />}

        {isAiConnected ? (
          <>
            <Box row align="center" gap={2} p={3} bg="surface100" radius="md">
              <Icon as={CircleCheck} size={20} color="success" />
              <Text flex>Connected. Your key is kept in this phone&apos;s secure storage.</Text>
            </Box>
            <Text variant="caption" color="inkMuted">
              {privacyLine}
            </Text>
            <Button variant="ghost" full label="Disconnect" onPress={() => void handleDisconnect()} />
          </>
        ) : (
          <>
            <Tap
              row
              align="center"
              gap={2}
              hitSlop={space[2]}
              accessibilityRole="link"
              onPress={handleOpenKeysPage}
              accessibilityLabel={`Get a key on ${keysHost}`}>
              <Icon as={ExternalLink} size={18} color="accentText" />
              <Text variant="label" color="accentText" style={styles.link}>
                Get a key on {keysHost}
              </Text>
            </Tap>
            {!!ai.setupHint && (
              <Box row gap={2} p={3} bg="surface100" radius="md">
                <Icon as={Info} size={20} color="inkMuted" />
                <Text flex variant="label" color="inkMuted">
                  {ai.setupHint}
                </Text>
              </Box>
            )}
            <TextField
              label={`${ai.name} key`}
              icon={KeyRound}
              value={keyDraft}
              onChangeText={setKeyDraft}
              placeholder={ai.keyPlaceholder}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="done"
              onSubmitEditing={() => void handleConnect()}
            />
            <Text variant="caption" color="inkMuted">
              The key is checked with {ai.company}, then kept in this phone&apos;s secure storage. {privacyLine}
            </Text>
            <Button variant="primary" full label="Connect" loading={isCheckingKey} disabled={!keyDraft.trim()} onPress={() => void handleConnect()} />
          </>
        )}
      </ScrollView>
    </Box>
  );
};
