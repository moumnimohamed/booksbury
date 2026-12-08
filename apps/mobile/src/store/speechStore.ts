import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import { create } from 'zustand';

import { speakerIdFor } from '@/constants/readAloudVoices';
import { audioFocus } from '@/services/audio/audioFocus';
import { ttsEngine } from '@/services/speech/ttsEngine';
import { useSettingsStore } from '@/store/settingsStore';
import { isAppLanguage, type AppLanguage } from '@/utils/appLanguage';

type SpeechState = {
  /** Key of the text being read aloud (a flashcard id), or null. */
  speakingId: string | null;
};

type SpeechActions = {
  /**
   * Reads `text` aloud. The book player is not used: nothing opens and the
   * mini player does not appear. A book or a text being read aloud is
   * paused, so the two do not talk over each other.
   *
   * When the read-aloud voice of the text's language is already downloaded,
   * it is used. Otherwise, the phone's own voice reads it: a flashcard never
   * starts a voice download.
   */
  speak: (id: string, text: string, language?: string) => void;
  stop: () => void;
};

/** A language code the speech engine understands, like "en" or "fr-FR". "auto" and odd values are dropped. */
const asLanguage = (code?: string): string | undefined => (code && /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(code) ? code : undefined);

/** The read-aloud language for a code like "fr" or "fr-FR", if the app has a voice for it. */
const voiceLanguage = (code?: string): AppLanguage | null => {
  const base = code?.toLowerCase().split('-')[0];
  return isAppLanguage(base) ? base : null;
};

let clip: { player: AudioPlayer; uri: string } | null = null;

const releaseClip = (): void => {
  const current = clip;
  clip = null;
  if (!current) return;
  try {
    current.player.remove();
  } catch {
    // The native player may already be gone.
  }
  ttsEngine.discardClip(current.uri);
};

export const useSpeechStore = create<SpeechState & SpeechActions>()((set, get) => {
  const speakWithPhone = (text: string, language: string | undefined, finish: () => void): void => {
    Speech.speak(text, {
      language: asLanguage(language),
      rate: 0.95,
      onDone: finish,
      onStopped: finish,
      onError: finish,
    });
  };

  const speakWithVoice = async (id: string, text: string, language: AppLanguage, finish: () => void): Promise<void> => {
    const speakerId = speakerIdFor(language, useSettingsStore.getState().readAloudVoice);
    const uri = await ttsEngine.synthesize(language, speakerId, text, `card_${Date.now()}`);
    if (get().speakingId !== id || !uri) {
      if (uri) ttsEngine.discardClip(uri);
      finish();
      return;
    }
    const player = createAudioPlayer({ uri });
    clip = { player, uri };
    player.addListener('playbackStatusUpdate', (status) => {
      if (status.didJustFinish) finish();
    });
    player.play();
  };

  return {
    speakingId: null,

    speak: (id, text, language) => {
      void Speech.stop();
      releaseClip();
      audioFocus.claim('speech');
      set({ speakingId: id });
      // Only the card that started speaking clears the state, not one replaced since.
      const finish = (): void => {
        if (get().speakingId !== id) return;
        releaseClip();
        set({ speakingId: null });
      };
      const appLanguage = voiceLanguage(language);
      if (!appLanguage) {
        speakWithPhone(text, language, finish);
        return;
      }
      void (async () => {
        try {
          if (!(await ttsEngine.isVoiceDownloaded(appLanguage))) throw new Error('voice not downloaded');
          await speakWithVoice(id, text, appLanguage, finish);
        } catch {
          if (get().speakingId === id) speakWithPhone(text, language, finish);
        }
      })();
    },

    stop: () => {
      set({ speakingId: null });
      void Speech.stop();
      releaseClip();
    },
  };
});

audioFocus.register('speech', () => {
  if (useSpeechStore.getState().speakingId) useSpeechStore.getState().stop();
});
