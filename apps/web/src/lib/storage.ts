import type { Flashcard } from './types';
import type { CardCollection } from '@booksbury/shared';
import { seedCards } from './types';

const read = <T>(key: string, fallback: T): T => {
  if (typeof window === 'undefined') return fallback;
  try {
    return JSON.parse(localStorage.getItem(key) ?? '') as T;
  } catch {
    return fallback;
  }
};

// Older versions mixed account and preview cards in a single browser cache.
const demoKey = 'booksbury.web.demo.cards';
export const loadCards = () => read<Flashcard[]>(demoKey, seedCards);
export const saveCards = (cards: Flashcard[]) => localStorage.setItem(demoKey, JSON.stringify(cards));
const collectionKey = 'booksbury.web.demo.collections';
export const loadCollections = () => read<CardCollection[]>(collectionKey, []);
export const saveCollections = (items: CardCollection[]) => localStorage.setItem(collectionKey, JSON.stringify(items));

export type WebPreferences = { displayName: string; language: string; theme: string; kidsMode: boolean };
const preferencesKey = (uid: string) => `booksbury.web.preferences.${uid}`;
export const loadPreferences = (uid: string, displayName: string): WebPreferences => {
  const saved = read<Partial<WebPreferences>>(preferencesKey(uid), {});
  return {
    displayName: saved.displayName ?? displayName,
    language: saved.language ?? 'en',
    theme: saved.theme ?? 'Light',
    kidsMode: saved.kidsMode ?? false,
  };
};
export const savePreferences = (uid: string, settings: WebPreferences) => localStorage.setItem(preferencesKey(uid), JSON.stringify(settings));
