import AsyncStorage from '@react-native-async-storage/async-storage';
import { reloadAppAsync } from 'expo';
import { I18nManager } from 'react-native';

import { storageKey } from '@/services/storage/keyValueStore';
import { isRtlLanguage, type AppLanguage } from '@/utils/appLanguage';

const RESTART_GUARD_KEY = storageKey('direction-restart');

export type DirectionResult = 'unchanged' | 'restarting' | 'manual';

/** `true` when the layout on screen runs the other way than `language` is written. */
export const needsDirectionChange = (language: AppLanguage): boolean => I18nManager.isRTL !== isRtlLanguage(language);

/**
 * Makes the layout follow the language: right to left for Arabic. React Native
 * only reads the direction when it starts, so a change restarts the app once.
 *
 * `manual` means the restart could not be done, or already ran for this
 * language without flipping the layout: the caller asks to reopen the app. The
 * guard stops a phone that ignores the direction from restarting in a loop.
 */
export const applyLayoutDirection = async (language: AppLanguage): Promise<DirectionResult> => {
  const isRtl = isRtlLanguage(language);
  I18nManager.allowRTL(isRtl);
  I18nManager.forceRTL(isRtl);
  if (!needsDirectionChange(language)) {
    await AsyncStorage.removeItem(RESTART_GUARD_KEY).catch(() => undefined);
    return 'unchanged';
  }
  const guard = await AsyncStorage.getItem(RESTART_GUARD_KEY).catch(() => null);
  if (guard === language) return 'manual';
  try {
    await AsyncStorage.setItem(RESTART_GUARD_KEY, language);
    await reloadAppAsync('Layout direction changed');
    return 'restarting';
  } catch {
    return 'manual';
  }
};
