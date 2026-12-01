import * as Speech from 'expo-speech';
import { create } from 'zustand';

import { playerService } from '@/services/audio/playerService';

type SpeechState = {
  /** Key of the text being read aloud (a flashcard id), or null. */
  speakingId: string | null;
};

type SpeechActions = {
  /**
   * Reads `text` aloud with the phone's voice. The book player is not used:
   * nothing opens and the mini player does not appear. A book that is
   * playing is paused, so the two do not talk over each other.
   */
  speak: (id: string, text: string, language?: string) => void;
  stop: () => void;
};

/** A language code the speech engine understands, like "en" or "fr-FR". "auto" and odd values are dropped. */
const asLanguage = (code?: string): string | undefined =>
  code && /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(code) ? code : undefined;

export const useSpeechStore = create<SpeechState & SpeechActions>()((set, get) => ({
  speakingId: null,

  speak: (id, text, language) => {
    void Speech.stop();
    playerService.pause();
    set({ speakingId: id });
    // Only the card that started speaking clears the state, not one replaced since.
    const finish = (): void => {
      if (get().speakingId === id) set({ speakingId: null });
    };
    Speech.speak(text, {
      language: asLanguage(language),
      rate: 0.95,
      onDone: finish,
      onStopped: finish,
      onError: finish,
    });
  },

  stop: () => {
    set({ speakingId: null });
    void Speech.stop();
  },
}));
