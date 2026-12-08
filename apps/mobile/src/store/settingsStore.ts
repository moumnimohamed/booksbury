import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { DEFAULT_ENGLISH_VOICE, type EnglishVoiceKey, type ReadAloudRate } from '@/constants/readAloudVoices';
import { systemLanguage } from '@/services/app/systemLanguage';
import { storageKey } from '@/services/storage/keyValueStore';
import { deviceLanguage } from '@/services/translation/translationService';
import type { PlaybackRate, SkipInterval } from '@/types/audiobook';
import { isAppLanguage, type AppLanguage } from '@/utils/appLanguage';
import { withFirst } from '@/utils/imageProviderChain';

/** Whisper models offered for on-device speech-to-text. */
export const WHISPER_MODELS = ['tiny', 'base'] as const;
export type WhisperModelName = (typeof WHISPER_MODELS)[number];

/** Text settings of the reader, like the "Aa" panel of e-book apps. */
export const READER_FONTS = ['sans', 'serif', 'legible'] as const;
export const READER_SPACINGS = ['compact', 'normal', 'relaxed'] as const;
export const READER_MARGINS = ['narrow', 'normal', 'wide'] as const;
export const READER_ALIGNS = ['left', 'justify'] as const;
export const READER_PAGES = ['auto', 'white', 'beige', 'dark', 'black'] as const;

/** App themes offered in Profile. "system" (Auto) follows the phone's light or dark mode. */
export const APP_THEMES = ['light', 'dark', 'system'] as const;
export type AppThemeName = (typeof APP_THEMES)[number];
export const READER_FONT_SIZES = [14, 15, 16, 17, 18, 20, 22, 24, 26, 28] as const;

export type ReaderPrefs = {
  font: (typeof READER_FONTS)[number];
  fontSize: (typeof READER_FONT_SIZES)[number];
  spacing: (typeof READER_SPACINGS)[number];
  margins: (typeof READER_MARGINS)[number];
  align: (typeof READER_ALIGNS)[number];
  page: (typeof READER_PAGES)[number];
  /** Red night filter over the reader. It also switches the page to black. */
  isRedFilterOn: boolean;
};

export const DEFAULT_READER_PREFS: ReaderPrefs = {
  font: 'sans',
  fontSize: 18,
  spacing: 'normal',
  margins: 'normal',
  align: 'left',
  page: 'auto',
  isRedFilterOn: false,
};

type SettingsState = {
  playbackRate: PlaybackRate;
  skipBackSec: SkipInterval;
  skipForwardSec: SkipInterval;
  /** Genre keys picked during onboarding, shown first on Home. */
  favoriteGenres: string[];
  /** `true` once the onboarding was completed or skipped. */
  onboarded: boolean;
  /** Model used to turn audio without captions into text. */
  whisperModel: WhisperModelName;
  reader: ReaderPrefs;
  appTheme: AppThemeName;
  /** The language to learn: the app's texts and the suggested books are in it. Arabic also mirrors the layout. */
  language: AppLanguage;
  /** `false` until the learner picks a language: the app then follows the phone's language at each start. */
  hasChosenLanguage: boolean;
  /** The onboarding page to reopen on after the restart that a change of reading direction needs. */
  onboardingResumeIndex: number | null;
  /** Language flashcards are translated to when tapped. */
  translateTo: string;
  /** The mascot dial of DESIGN.md: bigger targets, more Dunkey, safe images, pause while selecting. */
  kidsMode: boolean;
  /** First name for the greeting on Home. Empty until given in Profile. */
  learnerName: string;
  /** Ids of the image AIs in the order they are tried. Empty: the default order. */
  imageProviderOrder: string[];
  /** Ids of the paid AIs the learner connected (see connectedAis.ts). Their keys are in secure storage. */
  connectedAiIds: string[];
  /** Kokoro voice that reads English text books. */
  readAloudVoice: EnglishVoiceKey;
  /** Speed of the read-aloud voice. */
  readAloudRate: ReadAloudRate;
  isHydrated: boolean;
};

type SettingsActions = {
  setPlaybackRate: (rate: PlaybackRate) => void;
  setSkipBackSec: (seconds: SkipInterval) => void;
  setSkipForwardSec: (seconds: SkipInterval) => void;
  setFavoriteGenres: (keys: string[]) => void;
  completeOnboarding: (keys: string[]) => void;
  setWhisperModel: (model: WhisperModelName) => void;
  setReader: (changes: Partial<ReaderPrefs>) => void;
  resetReader: () => void;
  setAppTheme: (theme: AppThemeName) => void;
  /** The learner picks a language: the app keeps it, whatever the phone's language becomes. */
  setLanguage: (language: AppLanguage) => void;
  /** At each start: takes the phone's language, unless the learner picked one. */
  followSystemLanguage: () => void;
  setOnboardingResumeIndex: (index: number | null) => void;
  setTranslateTo: (code: string) => void;
  setKidsMode: (isKidsMode: boolean) => void;
  setLearnerName: (name: string) => void;
  setImageProviderOrder: (ids: string[]) => void;
  /** Adds or removes a paid AI from the connected ones. */
  setAiConnected: (id: string, isConnected: boolean) => void;
  setReadAloudVoice: (voice: EnglishVoiceKey) => void;
  setReadAloudRate: (rate: ReadAloudRate) => void;
  reset: () => void;
};

const defaults = {
  playbackRate: 1,
  skipBackSec: 15,
  skipForwardSec: 30,
  favoriteGenres: [],
  onboarded: false,
  whisperModel: 'base',
  reader: DEFAULT_READER_PREFS,
  appTheme: 'light',
  // The app starts in the phone's language when it has it.
  language: systemLanguage(),
  hasChosenLanguage: false,
  onboardingResumeIndex: null,
  translateTo: deviceLanguage(),
  kidsMode: false,
  learnerName: '',
  imageProviderOrder: [],
  connectedAiIds: [],
  readAloudVoice: DEFAULT_ENGLISH_VOICE,
  readAloudRate: 1,
} satisfies Omit<SettingsState, 'isHydrated'>;

type Persisted = Omit<SettingsState, 'isHydrated'>;

/** User preferences, persisted with AsyncStorage. */
export const useSettingsStore = create<SettingsState & SettingsActions>()(
  persist(
    (set) => ({
      ...defaults,
      isHydrated: false,
      setPlaybackRate: (playbackRate) => set({ playbackRate }),
      setSkipBackSec: (skipBackSec) => set({ skipBackSec }),
      setSkipForwardSec: (skipForwardSec) => set({ skipForwardSec }),
      setFavoriteGenres: (favoriteGenres) => set({ favoriteGenres }),
      completeOnboarding: (favoriteGenres) => set({ favoriteGenres, onboarded: true }),
      setWhisperModel: (whisperModel) => set({ whisperModel }),
      setReader: (changes) => set((state) => ({ reader: { ...state.reader, ...changes } })),
      resetReader: () => set({ reader: DEFAULT_READER_PREFS }),
      setAppTheme: (appTheme) => set({ appTheme }),
      setLanguage: (language) => set({ language, hasChosenLanguage: true }),
      followSystemLanguage: () =>
        set((state) => {
          const language = systemLanguage();
          return state.hasChosenLanguage || state.language === language ? state : { language };
        }),
      setOnboardingResumeIndex: (onboardingResumeIndex) => set({ onboardingResumeIndex }),
      setTranslateTo: (translateTo) => set({ translateTo }),
      setKidsMode: (kidsMode) => set({ kidsMode }),
      setLearnerName: (learnerName) => set({ learnerName: learnerName.trim() }),
      setImageProviderOrder: (imageProviderOrder) => set({ imageProviderOrder }),
      setAiConnected: (id, isConnected) =>
        set((state) => ({
          connectedAiIds: isConnected ? [...state.connectedAiIds.filter((other) => other !== id), id] : state.connectedAiIds.filter((other) => other !== id),
          // An AI the learner just connected (and pays for) paints first. It can still be moved in AI order.
          ...(isConnected && { imageProviderOrder: withFirst(state.imageProviderOrder, [id]) }),
        })),
      setReadAloudVoice: (readAloudVoice) => set({ readAloudVoice }),
      setReadAloudRate: (readAloudRate) => set({ readAloudRate }),
      // Keeps the onboarding answer, the language, the theme and Kids mode: deleting data should not change how the app looks.
      reset: () =>
        set((state) => ({
          ...defaults,
          onboarded: state.onboarded,
          language: state.language,
          hasChosenLanguage: state.hasChosenLanguage,
          appTheme: state.appTheme,
          kidsMode: state.kidsMode,
        })),
    }),
    {
      name: storageKey('settings'),
      // Version 2 dropped the YouTube Data API key. Version 3 added genres,
      // onboarding and the Whisper model, which take their defaults. Version 4
      // dropped painted covers. Version 5 added app themes: the reader page that
      // was "cream" by default now follows the theme. Version 6 removed the cream
      // theme and page: the app becomes white and a cream page becomes beige.
      // Version 7 (Dunkey design) renamed the "white" theme to "light".
      // Version 8 replaced the ChatGPT switch with a list of connected AIs.
      // Version 9 moved the connected AIs to the top of the AI order: they were
      // tried after the free ones, so a paid AI only painted when all of those failed.
      // Version 10 added the language. Version 11 makes the app follow the phone's
      // language until the learner picks one: a language saved by version 10 that is
      // not the phone's was picked, so it is kept.
      version: 11,
      migrate: (persisted, version) => {
        const { youtubeApiKey: _key, paintedCovers: _covers, isChatGptConnected, ...rest } = (persisted ?? {}) as Record<string, unknown>;
        if (version < 8) rest.connectedAiIds = isChatGptConnected === true ? ['chatgpt'] : [];
        if (version < 9) {
          const connected = Array.isArray(rest.connectedAiIds) ? (rest.connectedAiIds as string[]) : [];
          const order = Array.isArray(rest.imageProviderOrder) ? (rest.imageProviderOrder as string[]) : [];
          rest.imageProviderOrder = withFirst(order, connected);
        }
        if (version < 11) rest.hasChosenLanguage = version === 10 && isAppLanguage(rest.language) && rest.language !== systemLanguage();
        const reader = rest.reader as Partial<ReaderPrefs> | undefined;
        const savedPage = reader?.page as string | undefined;
        if (version < 5 && savedPage === 'cream') rest.reader = { ...reader, page: 'auto' };
        else if (savedPage === 'cream') rest.reader = { ...reader, page: 'beige' };
        if (rest.appTheme === 'cream' || rest.appTheme === 'white') rest.appTheme = 'light';
        // People who used the app before onboarding existed skip it.
        return (version < 3 ? { ...rest, onboarded: true } : rest) as Partial<Persisted>;
      },
      // Settings saved before the reader settings existed get the defaults for them.
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<Persisted>;
        return { ...current, ...saved, reader: { ...DEFAULT_READER_PREFS, ...saved.reader } };
      },
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({
        playbackRate,
        skipBackSec,
        skipForwardSec,
        favoriteGenres,
        onboarded,
        whisperModel,
        reader,
        appTheme,
        language,
        hasChosenLanguage,
        onboardingResumeIndex,
        translateTo,
        kidsMode,
        learnerName,
        imageProviderOrder,
        connectedAiIds,
        readAloudVoice,
        readAloudRate,
      }): Persisted => ({
        playbackRate,
        skipBackSec,
        skipForwardSec,
        favoriteGenres,
        onboarded,
        whisperModel,
        reader,
        appTheme,
        language,
        hasChosenLanguage,
        onboardingResumeIndex,
        translateTo,
        kidsMode,
        learnerName,
        imageProviderOrder,
        connectedAiIds,
        readAloudVoice,
        readAloudRate,
      }),
      onRehydrateStorage: () => () => {
        useSettingsStore.setState({ isHydrated: true });
      },
    },
  ),
);

/** Resolves once the persisted settings have been read. */
export const settingsReady = (): Promise<void> => {
  if (useSettingsStore.persist.hasHydrated()) return Promise.resolve();
  return new Promise((resolve) => {
    const unsubscribe = useSettingsStore.persist.onFinishHydration(() => {
      unsubscribe();
      resolve();
    });
  });
};
