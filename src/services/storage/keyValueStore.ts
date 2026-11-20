import AsyncStorage from '@react-native-async-storage/async-storage';

/** Prefix shared by every key the app writes, so the data is easy to find. */
const NAMESPACE = 'booksbury';

export const storageKey = (...parts: string[]): string => [NAMESPACE, ...parts].join(':');

function parse<T>(raw: string | null): T | null {
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    // A corrupted entry must not break the app. Treat it as missing.
    return null;
  }
}

export async function readJson<T>(key: string): Promise<T | null> {
  return parse<T>(await AsyncStorage.getItem(key));
}

export async function readManyJson<T>(keys: readonly string[]): Promise<(T | null)[]> {
  if (keys.length === 0) return [];
  const entries = await AsyncStorage.multiGet([...keys]);
  return entries.map(([, raw]) => parse<T>(raw));
}

export async function writeJson(key: string, value: unknown): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

export async function removeKeys(...keys: string[]): Promise<void> {
  await AsyncStorage.multiRemove(keys);
}

export async function clearNamespace(): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  await AsyncStorage.multiRemove(keys.filter((key) => key.startsWith(`${NAMESPACE}:`)));
}
