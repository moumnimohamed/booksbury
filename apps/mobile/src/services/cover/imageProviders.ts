import { CONNECTED_AI_PROVIDERS } from './connectedAis';
import { FREE_PROVIDERS } from './freeImageProviders';
import type { ImageProvider } from './http';

export { FREE_PROVIDERS } from './freeImageProviders';
export { ProviderError, type GeneratedImage, type ImageProvider, type ImageRequest } from './http';

/**
 * Every AI, in the default order: the free ones, then the AIs the learner
 * connects (skipped until connected). The learner can change the order in
 * Profile.
 */
export const IMAGE_PROVIDERS: readonly ImageProvider[] = [...FREE_PROVIDERS, ...CONNECTED_AI_PROVIDERS];
