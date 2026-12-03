import { create } from 'zustand';

/** How the last call to one image AI went. */
export type ImageAttempt = {
  isPainted: boolean;
  /** Why it failed, or empty when it painted. */
  message: string;
  /** Epoch milliseconds. */
  at: number;
};

type ImageAttemptState = {
  /** By AI id. For this session only: a busy AI may be fine tomorrow. */
  lastAttempts: Record<string, ImageAttempt>;
};

type ImageAttemptActions = {
  record: (providerId: string, attempt: ImageAttempt) => void;
};

/**
 * The last result of each image AI, shown in Profile > AI order so the
 * learner can see why an AI placed first was skipped.
 */
export const useImageAttemptStore = create<ImageAttemptState & ImageAttemptActions>()((set) => ({
  lastAttempts: {},
  record: (providerId, attempt) => set((state) => ({ lastAttempts: { ...state.lastAttempts, [providerId]: attempt } })),
}));
