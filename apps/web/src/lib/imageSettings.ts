export type ImageProviderInfo = {
  id: string;
  name: string;
  company: string;
  group: 'free' | 'popular' | 'china' | 'others';
  hasSafeFilter: boolean;
  note: string;
  keysPage: string;
};

export type ImageSettings = { order: string[]; keys: Record<string, string> };

const storageKey = (uid: string) => `booksbury.web.image-ais.${uid}`;

/** Browser-only settings: keys never enter Appwrite or the mobile app. */
export function loadImageSettings(uid: string): ImageSettings {
  try {
    const found = JSON.parse(localStorage.getItem(storageKey(uid)) ?? '{}') as Partial<ImageSettings>;
    return {
      order: Array.isArray(found.order) ? found.order.filter((id): id is string => typeof id === 'string') : [],
      keys: found.keys && typeof found.keys === 'object' && !Array.isArray(found.keys) ? found.keys : {},
    };
  } catch { return { order: [], keys: {} }; }
}

export function saveImageSettings(uid: string, settings: ImageSettings) {
  localStorage.setItem(storageKey(uid), JSON.stringify(settings));
}

export function orderedProviders(providers: readonly ImageProviderInfo[], order: readonly string[]) {
  const ranks = new Map(order.map((id, index) => [id, index]));
  return [...providers].sort((a, b) => (ranks.get(a.id) ?? Infinity) - (ranks.get(b.id) ?? Infinity));
}
