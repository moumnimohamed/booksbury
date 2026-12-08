import { signOut } from '@/services/appwrite/authService';
import { audioSourceService } from '@/services/audio/audioSourceService';
import { playerService } from '@/services/audio/playerService';
import { removeAllAiKeys } from '@/services/cover/connectedAis';
import { coverService } from '@/services/cover/coverService';
import { clearNamespace } from '@/services/storage/keyValueStore';
import { transcriptService } from '@/services/transcript/transcriptService';
import { readAloudService } from '@/services/speech/readAloudService';
import { ttsEngine } from '@/services/speech/ttsEngine';
import { youtubeService } from '@/services/youtube/youtubeService';
import { useAuthStore } from '@/store/authStore';
import { useFlashcardStore } from '@/store/flashcardStore';
import { useLearningStore } from '@/store/learningStore';
import { useLibraryStore } from '@/store/libraryStore';
import { useProgressStore } from '@/store/progressStore';
import { useRewardStore } from '@/store/rewardStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useSuggestionCoverStore } from '@/store/suggestionCoverStore';
import { useTextBookStore } from '@/store/textBookStore';
import { useTranscriptStore } from '@/store/transcriptStore';

/**
 * Clears everything Dunkey keeps on this phone: books and their audio files,
 * texts, text books and the read-aloud voices, flashcards, learning progress, XP and streak, covers, AI keys and
 * settings, then signs out. The account in Appwrite is not touched (deleting
 * it is accountDeletion.ts). Used by "Delete data on this phone" and after an
 * account is deleted.
 */
export const clearLocalData = async (): Promise<void> => {
  await playerService.stop();
  await readAloudService.stop();
  if (useAuthStore.getState().user) await signOut().catch(() => null);
  Object.values(useLibraryStore.getState().books).forEach((book) => {
    audioSourceService.discard(book.audioSource);
    coverService.discard(book.cover);
  });
  useFlashcardStore.getState().clear();
  useLearningStore.getState().clear();
  useRewardStore.getState().clear();
  transcriptService.clear();
  useTranscriptStore.setState({ transcripts: {}, transcriptErrors: {} });
  youtubeService.clearCache();
  useLibraryStore.getState().clear();
  useProgressStore.getState().clear();
  useTextBookStore.getState().clear();
  await ttsEngine.removeVoices().catch(() => null);
  useSuggestionCoverStore.getState().clear();
  await removeAllAiKeys();
  useSettingsStore.getState().reset();
  await clearNamespace();
};
