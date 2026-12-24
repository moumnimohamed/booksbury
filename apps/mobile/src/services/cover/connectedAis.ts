import * as SecureStore from 'expo-secure-store';

import { i18n } from '../../i18n/i18n';
import { useSettingsStore } from '../../store/settingsStore';
import { ProviderError, type ImageProvider } from './http';
import { CONNECTED_AIS } from './connectedAiDefinitions';

export * from './connectedAiDefinitions';

// ---------------------------------------------------------------- Key storage

const keyName = (id: string): string => `dunkey.ai-key.${id}`;
/** Where the OpenAI key was kept before several AIs could be connected. */
const LEGACY_OPENAI_KEY = 'dunkey.openai-api-key';

export const getAiKey = (id: string): Promise<string | null> => SecureStore.getItemAsync(keyName(id)).catch(() => null);

export const saveAiKey = (id: string, key: string): Promise<void> => SecureStore.setItemAsync(keyName(id), key.trim());

export const removeAiKey = (id: string): Promise<void> => SecureStore.deleteItemAsync(keyName(id)).catch(() => undefined);

export const removeAllAiKeys = async (): Promise<void> => {
  await Promise.all([...CONNECTED_AIS.map((ai) => removeAiKey(ai.id)), SecureStore.deleteItemAsync(LEGACY_OPENAI_KEY).catch(() => undefined)]);
};

/** Moves a key saved by an older version of the app to its new name. Safe to run at every launch. */
export const migrateLegacyAiKeys = async (): Promise<void> => {
  const legacy = await SecureStore.getItemAsync(LEGACY_OPENAI_KEY).catch(() => null);
  if (!legacy) return;
  if (!(await getAiKey('chatgpt'))) await saveAiKey('chatgpt', legacy);
  await SecureStore.deleteItemAsync(LEGACY_OPENAI_KEY).catch(() => undefined);
};

// ------------------------------------------------------------ As providers

/** Each connected AI as a link of the chain: skipped until the learner connects it. */
export const CONNECTED_AI_PROVIDERS: readonly ImageProvider[] = CONNECTED_AIS.map((ai) => ({
  id: ai.id,
  name: ai.name,
  noteKey: ai.noteKey,
  hasSafeFilter: ai.hasSafeFilter,
  isAvailable: () => useSettingsStore.getState().connectedAiIds.includes(ai.id),
  generate: async (request) => {
    const key = await getAiKey(ai.id);
    if (!key) throw new ProviderError(i18n.t('ai.errors.notConnected'));
    return ai.generate(request, key);
  },
}));
