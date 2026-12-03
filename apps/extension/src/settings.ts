/** User settings kept in chrome.storage.sync, so they follow the user's Chrome profile. */

export const FLOATING_BUTTON_KEY = 'floatingButtonEnabled';

export const readFloatingButtonEnabled = async (): Promise<boolean> => {
  const stored = await chrome.storage.sync.get(FLOATING_BUTTON_KEY);
  return stored[FLOATING_BUTTON_KEY] !== false;
};

export const writeFloatingButtonEnabled = (isEnabled: boolean): Promise<void> => chrome.storage.sync.set({ [FLOATING_BUTTON_KEY]: isEnabled });
