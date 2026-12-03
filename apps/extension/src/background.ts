/**
 * The service worker: owns Appwrite, the right-click menu and every write.
 * The popup and the content script ask it through runtime messages.
 */
import {
  addCard,
  AppwriteError,
  currentUser,
  GoogleSignInError,
  logInWithEmail,
  MissingConfigError,
  OfflineError,
  readRecentCards,
  SignedOutError,
  signInWithGoogle,
  signOut,
  type CardSource,
} from './appwrite';
import { cleanCardText } from './cardText';
import { isGoogleConfigured, missingConfig } from './config';
import type { AddResult, PopupState, RecentCardsResult, SignInResult, Toast, ToastTone, ToBackground, ToContent } from './messages';
import { MAX_CARD_TEXT, MAX_TITLE } from '@booksbury/shared';
import { toastForResult } from './toasts';

const MENU_ID = 'dunkey-add-selection';
const PENDING_CARD_KEY = 'pendingCard';
const BADGE_DURATION_MS = 4000;

/** A card caught while signed out, saved as soon as the user signs in. */
type PendingCard = { text: string; source: CardSource; tabId: number | null };

chrome.runtime.onInstalled.addListener(() => {
  // Menus survive worker restarts but not an update, so they are rebuilt here.
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: MENU_ID, title: 'Add to Dunkey flashcards', contexts: ['selection'] });
  });
});

const describeSource = (url: string | undefined, title: string | undefined): CardSource => {
  let hostname = '';
  try {
    hostname = url ? new URL(url).hostname : '';
  } catch {
    hostname = '';
  }
  const label = title?.trim() || hostname || 'A web page';
  return { url: url ?? null, title: label.slice(0, MAX_TITLE) };
};

const NOT_SET_UP = 'Dunkey for Chrome is not set up yet (see the README).';

const describeError = (error: unknown): string => {
  const message = error instanceof Error ? error.message : String(error);
  if (error instanceof OfflineError) return 'You seem to be offline.';
  if (error instanceof MissingConfigError) return NOT_SET_UP;
  if (error instanceof GoogleSignInError) return message;
  if (error instanceof AppwriteError) {
    // Log-in answers, in the words the app uses (src/utils/accountForm.ts).
    if (error.type === 'user_invalid_credentials') return 'Wrong email or password.';
    if (error.type === 'user_blocked') return 'This account is blocked.';
    if (error.type === 'general_rate_limit_exceeded') return 'Too many tries. Wait a minute, then try again.';
    // Appwrite checks the request origin against the project's platforms.
    if (error.type === 'general_unknown_origin') return 'Appwrite does not know this extension yet. Add it as a Web platform (see the README).';
    if (error.type.includes('provider_disabled')) return 'Google sign-in is off in Appwrite (Auth > Google).';
    // Not a lost session (asUser checks that): a table permission, or a Google token Appwrite does not accept.
    if (error.code === 401) return `Appwrite refused it. ${message}`;
    if (error.type === 'project_not_found') return 'Appwrite does not know this project id (see the README).';
    if (error.code === 404) return 'The flashcards table is missing in Appwrite.';
    if (error.code === 429) return 'Too many requests. Wait a minute and try again.';
    if (error.code >= 500) return 'Appwrite is having trouble. Try again in a moment.';
    return message;
  }
  // chrome.identity.launchWebAuthFlow rejects with these when the Google window is closed.
  if (/did not approve|canceled|cancelled|user closed/i.test(message)) return 'Sign-in was cancelled.';
  // Shown when Google cannot load the sign-in page, for example a wrong client id.
  if (/could not be loaded/i.test(message)) return 'Google sign-in is not set up yet (see the README).';
  return message;
};

const readPendingCard = async (): Promise<PendingCard | null> => {
  const stored = await chrome.storage.session.get(PENDING_CARD_KEY);
  return (stored[PENDING_CARD_KEY] as PendingCard | undefined) ?? null;
};

/** The popup holds the sign-in button. Opening it from code needs Chrome 127+, so a tab is the fallback. */
const openSignIn = async (): Promise<void> => {
  try {
    await chrome.action.openPopup();
  } catch {
    await chrome.tabs.create({ url: chrome.runtime.getURL('popup.html?view=tab') });
  }
};

const addSelection = async (rawText: string, source: CardSource, tabId: number | null): Promise<AddResult> => {
  const text = cleanCardText(rawText);
  if (!text) return { ok: false, reason: 'empty', message: 'Nothing selected.' };
  if (text.length > MAX_CARD_TEXT) return { ok: false, reason: 'too-long', message: `Keep it under ${MAX_CARD_TEXT} characters.` };
  // Without a backend there is nothing to sign in to, so no card is kept for later.
  if (missingConfig().length > 0) return { ok: false, reason: 'error', message: NOT_SET_UP };
  try {
    await addCard(text, source);
    return { ok: true, text };
  } catch (error) {
    if (error instanceof SignedOutError) {
      const pending: PendingCard = { text, source, tabId };
      await chrome.storage.session.set({ [PENDING_CARD_KEY]: pending });
      await openSignIn();
      return { ok: false, reason: 'signed-out', message: 'Sign in to Dunkey first.' };
    }
    return { ok: false, reason: 'error', message: describeError(error) };
  }
};

/** Pages where no script may run (the Web Store, the PDF viewer) get a badge on the toolbar icon instead. */
const flashBadge = async (tone: ToastTone): Promise<void> => {
  const isSuccess = tone === 'success';
  await chrome.action.setBadgeBackgroundColor({ color: tone === 'error' ? '#b53d27' : '#ffcc00' });
  await chrome.action.setBadgeTextColor({ color: tone === 'error' ? '#ffffff' : '#2a2000' });
  await chrome.action.setBadgeText({ text: isSuccess ? '✓' : '!' });
  setTimeout(() => void chrome.action.setBadgeText({ text: '' }), BADGE_DURATION_MS);
};

/**
 * Tabs opened before the extension was installed have no content script yet, so it is
 * injected on demand (the right-click grants activeTab for that tab).
 */
const showToastInTab = async (tabId: number | null | undefined, toast: Toast): Promise<void> => {
  if (tabId === null || tabId === undefined || tabId < 0) return flashBadge(toast.tone);
  const message: ToContent = { type: 'dunkey/toast', toast };
  try {
    await chrome.tabs.sendMessage(tabId, message, { frameId: 0 });
    return;
  } catch {
    // No content script in this tab yet.
  }
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
    await chrome.tabs.sendMessage(tabId, message, { frameId: 0 });
  } catch {
    await flashBadge(toast.tone);
  }
};

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== MENU_ID) return;
  void (async () => {
    const result = await addSelection(info.selectionText ?? '', describeSource(info.pageUrl ?? tab?.url, tab?.title), tab?.id ?? null);
    await showToastInTab(tab?.id, toastForResult(result));
  })();
});

const savePendingCard = async (): Promise<string | null> => {
  const pending = await readPendingCard();
  if (!pending) return null;
  await chrome.storage.session.remove(PENDING_CARD_KEY);
  const result = await addSelection(pending.text, pending.source, pending.tabId);
  void showToastInTab(pending.tabId, toastForResult(result));
  return result.ok ? result.text : null;
};

const handleMessage = async (message: ToBackground, sender: chrome.runtime.MessageSender): Promise<unknown> => {
  switch (message.type) {
    case 'dunkey/add-selection':
      return addSelection(message.text, describeSource(sender.tab?.url ?? sender.url, sender.tab?.title), sender.tab?.id ?? null);
    case 'dunkey/get-state': {
      const state: PopupState = {
        user: await currentUser(),
        pendingText: (await readPendingCard())?.text ?? null,
        missingConfig: missingConfig(),
        isGoogleAvailable: isGoogleConfigured(),
      };
      return state;
    }
    case 'dunkey/log-in':
    case 'dunkey/sign-in-google': {
      try {
        const user = message.type === 'dunkey/log-in' ? await logInWithEmail(message.email, message.password) : await signInWithGoogle();
        const result: SignInResult = { ok: true, user, savedPendingText: await savePendingCard() };
        return result;
      } catch (error) {
        const result: SignInResult = { ok: false, message: describeError(error) };
        return result;
      }
    }
    case 'dunkey/sign-out':
      await signOut();
      return { ok: true };
    case 'dunkey/recent-cards': {
      try {
        const result: RecentCardsResult = { ok: true, cards: await readRecentCards() };
        return result;
      } catch (error) {
        const result: RecentCardsResult = { ok: false, message: describeError(error), isSignedOut: error instanceof SignedOutError };
        return result;
      }
    }
  }
};

chrome.runtime.onMessage.addListener((message: ToBackground, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id) return false;
  handleMessage(message, sender).then(sendResponse, (error: unknown) => sendResponse({ ok: false, message: describeError(error) }));
  // Keeps the channel open for the async reply.
  return true;
});
