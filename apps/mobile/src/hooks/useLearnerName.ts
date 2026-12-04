import { useAuthStore } from '@/store/authStore';
import { useSettingsStore } from '@/store/settingsStore';
import { firstNameOf } from '@/utils/learnerName';

/** The name Dunkey calls the learner by: the one typed in Profile, else the account's first name, else `null`. */
export const useLearnerName = (): string | null => {
  const typedName = useSettingsStore((state) => state.learnerName);
  const accountName = useAuthStore((state) => state.user?.name ?? null);
  return firstNameOf(typedName, accountName);
};

/** The same name, for code outside React (toasts, notifications). */
export const currentLearnerName = (): string | null =>
  firstNameOf(useSettingsStore.getState().learnerName, useAuthStore.getState().user?.name ?? null);
