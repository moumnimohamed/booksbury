import { openBrowserAsync } from 'expo-web-browser';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import ExternalLink from 'lucide-react-native/icons/external-link';
import Info from 'lucide-react-native/icons/info';
import KeyRound from 'lucide-react-native/icons/key-round';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';
import { toast } from 'sonner-native';

import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { SheetScrollView } from '@/components/ui/SheetScrollView';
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
  const { t } = useTranslation();
  const isAiConnected = useSettingsStore((state) => state.connectedAiIds.includes(aiId));
  const setAiConnected = useSettingsStore((state) => state.setAiConnected);
  const [keyDraft, setKeyDraft] = useState('');
  const [isCheckingKey, setIsCheckingKey] = useState(false);

  const ai = connectedAiById(aiId);
  if (!ai) return null;

  const keysHost = ai.keysPage.replace(/^https?:\/\//, '').split('/')[0];
  const privacyLine = t('ai.privacyLine', { name: ai.name, company: ai.company });
  const keysLinkLabel = t('ai.getKeyOn', { host: keysHost });

  const handleOpenKeysPage = (): void => void openBrowserAsync(ai.keysPage);

  const handleConnect = async (): Promise<void> => {
    const key = keyDraft.trim();
    if (!key) return;
    setIsCheckingKey(true);
    const check = await ai.verifyKey(key);
    setIsCheckingKey(false);

    if (check === 'refused') {
      toast.error(t('ai.keyRefused'), { description: t('ai.keyRefusedDetail', { company: ai.company }) });
      return;
    }
    if (check === 'unreachable') {
      toast.error(t('ai.companyUnreachable', { company: ai.company }), { description: t('account.checkConnection') });
      return;
    }

    try {
      await saveAiKey(ai.id, key);
    } catch {
      toast.error(t('ai.keyNotSaved'), { description: t('ai.keyNotSavedDetail') });
      return;
    }
    setAiConnected(ai.id, true);
    toast.success(t('ai.connectedToast', { name: ai.name }), { description: t('ai.connectedToastDetail') });
    onDone();
  };

  const handleDisconnect = async (): Promise<void> => {
    await removeAiKey(ai.id);
    setAiConnected(ai.id, false);
    toast.success(t('ai.disconnectedToast', { name: ai.name }), { description: t('ai.disconnectedToastDetail') });
    onDone();
  };

  return (
    <Box style={styles.root}>
      <SheetScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Box gap={1}>
          <Text variant="title" accessibilityRole="header">
            {ai.name}
          </Text>
          <Text variant="label" color="inkMuted">
            {ai.company}
          </Text>
        </Box>
        <Text color="inkMuted">{`${t('ai.intro', { name: ai.name, company: ai.company })} ${t(ai.noteKey)}`}</Text>
        {!!ai.freeCreditCount && <Tag label={t('ai.freeCredits', { count: ai.freeCreditCount })} />}

        {isAiConnected ? (
          <>
            <Box row align="center" gap={2} p={3} bg="surface100" radius="md">
              <Icon as={CircleCheck} size={20} color="success" />
              <Text flex>{t('ai.connectedStatus')}</Text>
            </Box>
            <Text variant="caption" color="inkMuted">
              {privacyLine}
            </Text>
            <Button variant="ghost" full label={t('ai.disconnect')} onPress={() => void handleDisconnect()} />
          </>
        ) : (
          <>
            <Tap row align="center" gap={2} hitSlop={space[2]} accessibilityRole="link" onPress={handleOpenKeysPage} accessibilityLabel={keysLinkLabel}>
              <Icon as={ExternalLink} size={18} color="accentText" />
              <Text variant="label" color="accentText" style={styles.link}>
                {keysLinkLabel}
              </Text>
            </Tap>
            {!!ai.setupHintKey && (
              <Box row gap={2} p={3} bg="surface100" radius="md">
                <Icon as={Info} size={20} color="inkMuted" />
                <Text flex variant="label" color="inkMuted">
                  {t(ai.setupHintKey)}
                </Text>
              </Box>
            )}
            <TextField
              label={t('ai.keyLabel', { name: ai.name })}
              icon={KeyRound}
              value={keyDraft}
              onChangeText={setKeyDraft}
              placeholder={ai.keySample ?? t(ai.isToken ? 'ai.apiToken' : 'ai.apiKey')}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="done"
              onSubmitEditing={() => void handleConnect()}
            />
            <Text variant="caption" color="inkMuted">{`${t('ai.keyChecked', { company: ai.company })} ${privacyLine}`}</Text>
            <Button variant="primary" full label={t('ai.connect')} loading={isCheckingKey} disabled={!keyDraft.trim()} onPress={() => void handleConnect()} />
          </>
        )}
      </SheetScrollView>
    </Box>
  );
};
