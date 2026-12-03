/** Messages between the content script, the popup and the background worker. */

export type UserSummary = {
  uid: string;
  name: string;
  email: string;
  photoUrl: string | null;
};

export type RecentCard = {
  id: string;
  text: string;
  sourceTitle: string;
  sourceUrl: string | null;
  createdAt: number;
};

export type AddFailure = 'signed-out' | 'empty' | 'too-long' | 'error';

export type AddResult = { ok: true; text: string } | { ok: false; reason: AddFailure; message: string };

export type ToastTone = 'success' | 'error' | 'info';

export type Toast = { tone: ToastTone; title: string; detail?: string };

export type PopupState = {
  user: UserSummary | null;
  /** Text waiting to be saved once the user signs in. */
  pendingText: string | null;
  /** Build settings still missing (see config.ts), empty when sign-in can work. */
  missingConfig: string[];
  /** `true` when this build has a Google client id, so the popup offers Google too. */
  isGoogleAvailable: boolean;
};

export type SignInResult = { ok: true; user: UserSummary; savedPendingText: string | null } | { ok: false; message: string };

export type RecentCardsResult = { ok: true; cards: RecentCard[] } | { ok: false; message: string; isSignedOut: boolean };

export type ToBackground =
  | { type: 'dunkey/add-selection'; text: string }
  | { type: 'dunkey/get-state' }
  | { type: 'dunkey/log-in'; email: string; password: string }
  | { type: 'dunkey/sign-in-google' }
  | { type: 'dunkey/sign-out' }
  | { type: 'dunkey/recent-cards' };

export type ToContent = { type: 'dunkey/toast'; toast: Toast };

/** Typed wrapper around chrome.runtime.sendMessage for the popup and the content script. */
export const askBackground = <T,>(message: ToBackground): Promise<T> => chrome.runtime.sendMessage<ToBackground, T>(message);
