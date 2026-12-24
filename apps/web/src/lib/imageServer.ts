import 'server-only';

import { CONNECTED_AIS } from '../../../mobile/src/services/cover/connectedAiDefinitions';
import { FREE_PROVIDERS } from '../../../mobile/src/services/cover/freeImageProviders';
import { ProviderError, toDataUri, type ImageRequest } from '../../../mobile/src/services/cover/http';
import { buildPassagePrompt, IMAGE_SIZES, NEGATIVE_PROMPT } from '../../../mobile/src/utils/coverPrompt';
import { runChain } from '../../../mobile/src/utils/imageProviderChain';
import { i18n } from '../../../mobile/src/i18n/i18n';

export type ProviderInput = { id: string; key?: string };
const freeIds = new Set(FREE_PROVIDERS.map((provider) => provider.id));
const providers = [
  ...FREE_PROVIDERS.map((provider) => ({ id: provider.id, name: provider.name, company: 'Free', group: 'free',
    hasSafeFilter: provider.hasSafeFilter, note: i18n.t(provider.noteKey), keysPage: '' })),
  ...CONNECTED_AIS.map((provider) => ({ id: provider.id, name: provider.name, company: provider.company, group: provider.group,
    hasSafeFilter: provider.hasSafeFilter, note: i18n.t(provider.noteKey), keysPage: provider.keysPage })),
];

export const providerInfo = () => providers;

export async function verifyProviderKey(id: string, key: string) {
  const provider = CONNECTED_AIS.find((item) => item.id === id);
  if (!provider || !key || key.length > 500) throw new Error('Unknown provider or invalid key.');
  return provider.verifyKey(key);
}

export async function generateCardImage(text: string, ordered: readonly ProviderInput[], isSafe: boolean) {
  const request: ImageRequest = {
    prompt: buildPassagePrompt(text), negativePrompt: NEGATIVE_PROMPT,
    size: IMAGE_SIZES.card, isSafe, seed: Math.floor(Math.random() * 1_000_000) + 1,
  };
  const keys = new Map(ordered.filter((item) => typeof item.key === 'string' && item.key.length <= 500)
    .map((item) => [item.id, item.key!]));
  const order = ordered.map((input) => providers.find((item) => item.id === input.id)).filter((item): item is (typeof providers)[number] => !!item);
  const eligible = order.filter((item) => (!isSafe || item.hasSafeFilter) && (freeIds.has(item.id) || keys.has(item.id)));
  if (!eligible.length) throw new Error('No image AI is available. Connect a provider or turn off Kids mode.');
  const result = await runChain(eligible, 0, async (item) => {
    const free = FREE_PROVIDERS.find((provider) => provider.id === item.id);
    let generated;
    if (free) generated = await free.generate(request);
    else {
      const paid = CONNECTED_AIS.find((provider) => provider.id === item.id);
      if (!paid) throw new Error('Provider unavailable.');
      const key = keys.get(item.id);
      if (!key) throw new Error('Provider is not connected.');
      generated = await paid.generate(request, key);
    }
    if (generated.bytes.byteLength > 5 * 1024 * 1024) throw new Error('Image exceeds the 5 MB card limit.');
    return generated;
  }, (error) => ({
    message: error instanceof Error ? error.message : 'Unknown error',
    retryAfterSec: error instanceof ProviderError ? error.retryAfterSec : null,
    isOffline: error instanceof ProviderError && error.isOffline,
    aiAnswer: error instanceof ProviderError ? error.aiAnswer : null,
  }));
  return { image: toDataUri(result.result), provider: eligible[result.providerIndex]!.name, skipped: result.failures };
}
