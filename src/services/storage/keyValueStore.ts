import AsyncStorage from '@react-native-async-storage/async-storage';

/** Prefix shared by every key the app writes, so the data is easy to find. */
const NAMESPACE = 'booksbury';

export const storageKey = (...parts: string[]): string => [NAMESPACE, ...parts].join(':');

const parse = <T>(raw: string | null): T | null => {
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    // A corrupted entry must not break the app. Treat it as missing.
    return null;
  }
};

export const readJson = async <T>(key: string): Promise<T | null> => {
  return parse<T>(await AsyncStorage.getItem(key));
};

export const readManyJson = async <T>(keys: readonly string[]): Promise<(T | null)[]> => {
  if (keys.length === 0) return [];
  const entries = await AsyncStorage.multiGet([...keys]);
  return entries.map(([, raw]) => parse<T>(raw));
};

export const writeJson = async (key: string, value: unknown): Promise<void> => {
  await AsyncStorage.setItem(key, JSON.stringify(value));
};

export const removeKeys = async (...keys: string[]): Promise<void> => {
  await AsyncStorage.multiRemove(keys);
};

export const clearNamespace = async (): Promise<void> => {
  const keys = await AsyncStorage.getAllKeys();
  await AsyncStorage.multiRemove(keys.filter((key) => key.startsWith(`${NAMESPACE}:`)));
};
