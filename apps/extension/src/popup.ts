/**
 * The toolbar popup. It holds no Appwrite code: the background worker logs in
 * and reads the cards, so a Google sign-in finishes even if the Google window
 * closes the popup. Email and password are the same as the Dunkey app's account.
 */
import { askBackground, type PopupState, type RecentCard, type RecentCardsResult, type SignInResult, type UserSummary } from './messages';
import { readFloatingButtonEnabled, writeFloatingButtonEnabled } from './settings';
import { snippet } from './toasts';

type ViewName = 'loading' | 'signed-out' | 'signed-in';

const SKELETON_COUNT = 3;

const byId = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`popup.html is missing #${id}`);
  return element as T;
};

const popup = byId<HTMLElement>('popup');
const logInForm = byId<HTMLFormElement>('log-in-form');
const emailInput = byId<HTMLInputElement>('email');
const passwordInput = byId<HTMLInputElement>('password');
const logInButton = byId<HTMLButtonElement>('log-in');
const googleButton = byId<HTMLButtonElement>('sign-in-google');
const signInError = byId<HTMLParagraphElement>('sign-in-error');
const pendingNotice = byId<HTMLParagraphElement>('pending-notice');
const savedNotice = byId<HTMLParagraphElement>('saved-notice');
const avatar = byId<HTMLSpanElement>('avatar');
const userName = byId<HTMLParagraphElement>('user-name');
const userEmail = byId<HTMLParagraphElement>('user-email');
const floatingToggle = byId<HTMLInputElement>('floating-toggle');
const cardList = byId<HTMLOListElement>('card-list');
const cardsEmpty = byId<HTMLParagraphElement>('cards-empty');
const cardsError = byId<HTMLParagraphElement>('cards-error');
const signOutButton = byId<HTMLButtonElement>('sign-out');

const showView = (name: ViewName) => {
  document.querySelectorAll<HTMLElement>('[data-view]').forEach((view) => {
    view.hidden = view.dataset.view !== name;
  });
  popup.setAttribute('aria-busy', String(name === 'loading'));
};

const showMessage = (element: HTMLElement, message: string | null) => {
  element.textContent = message ?? '';
  element.hidden = !message;
};

const relativeTime = new Intl.RelativeTimeFormat('en', { numeric: 'auto', style: 'short' });

const formatAge = (createdAt: number): string => {
  const minutes = Math.round((Date.now() - createdAt) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return relativeTime.format(-minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (hours < 24) return relativeTime.format(-hours, 'hour');
  const days = Math.round(hours / 24);
  if (days < 7) return relativeTime.format(-days, 'day');
  return new Date(createdAt).toLocaleDateString('en', { day: 'numeric', month: 'short' });
};

const isWebUrl = (url: string | null): url is string => url !== null && /^https?:\/\//i.test(url);

const renderCard = (card: RecentCard): HTMLLIElement => {
  const item = document.createElement('li');
  item.className = 'card';

  const text = document.createElement('p');
  text.className = 'card-text';
  text.textContent = card.text;

  const source = document.createElement('p');
  source.className = 'card-source';
  const title = document.createElement(isWebUrl(card.sourceUrl) ? 'a' : 'span');
  title.className = 'card-source-title';
  title.textContent = card.sourceTitle || 'A web page';
  if (title instanceof HTMLAnchorElement && isWebUrl(card.sourceUrl)) {
    title.href = card.sourceUrl;
    title.target = '_blank';
    title.rel = 'noopener noreferrer';
  }
  const time = document.createElement('span');
  time.className = 'card-time';
  time.textContent = card.createdAt ? `· ${formatAge(card.createdAt)}` : '';
  source.append(title, time);

  item.append(text, source);
  return item;
};

const loadRecentCards = async () => {
  showMessage(cardsError, null);
  cardsEmpty.hidden = true;
  cardList.replaceChildren(
    ...Array.from({ length: SKELETON_COUNT }, () => {
      const skeleton = document.createElement('li');
      skeleton.className = 'card-skeleton';
      return skeleton;
    }),
  );
  const result = await askBackground<RecentCardsResult>({ type: 'dunkey/recent-cards' });
  if (!result.ok && result.isSignedOut) {
    renderSignedOut(null, []);
    return;
  }
  if (!result.ok) {
    cardList.replaceChildren();
    showMessage(cardsError, `Could not load your cards. ${result.message}`);
    return;
  }
  cardList.replaceChildren(...result.cards.map(renderCard));
  cardsEmpty.hidden = result.cards.length > 0;
};

const renderAvatar = (user: UserSummary) => {
  if (user.photoUrl) {
    const image = document.createElement('img');
    image.src = user.photoUrl;
    image.alt = '';
    image.referrerPolicy = 'no-referrer';
    avatar.replaceChildren(image);
  } else {
    avatar.textContent = (user.name.trim()[0] ?? '?').toUpperCase();
  }
};

const renderSignedIn = (user: UserSummary, savedPendingText: string | null) => {
  renderAvatar(user);
  userName.textContent = user.name;
  userEmail.textContent = user.email;
  showMessage(savedNotice, savedPendingText ? `Mzyan! “${snippet(savedPendingText, 40)}” is in.` : null);
  showView('signed-in');
  void readFloatingButtonEnabled().then((isEnabled) => {
    floatingToggle.checked = isEnabled;
  });
  void loadRecentCards();
};

const describeMissingConfig = (names: string[]): string =>
  `This build is not set up yet. Set ${names.join(', ')} in apps/extension/.env.local, run npm run build and reload the extension (see the README).`;

/** Good enough to catch typos. Appwrite checks the address itself too. */
const EMAIL_PATTERN = /^[^s@]+@[^s@]+.[^s@]+$/;

let isGoogleAvailable = false;

const setBusy = (isBusy: boolean) => {
  logInButton.disabled = isBusy;
  googleButton.disabled = isBusy;
  emailInput.disabled = isBusy;
  passwordInput.disabled = isBusy;
};

const renderSignedOut = (pendingText: string | null, missingConfig: string[]) => {
  const isConfigured = missingConfig.length === 0;
  showMessage(signInError, isConfigured ? null : describeMissingConfig(missingConfig));
  showMessage(pendingNotice, pendingText && isConfigured ? `Log in and “${snippet(pendingText, 40)}” is saved.` : null);
  setBusy(!isConfigured);
  logInButton.textContent = 'Log in';
  googleButton.hidden = !isGoogleAvailable;
  passwordInput.value = '';
  showView('signed-out');
  if (isConfigured) emailInput.focus();
};

const finishSignIn = (result: SignInResult, resetLabel: () => void) => {
  if (result.ok) {
    passwordInput.value = '';
    renderSignedIn(result.user, result.savedPendingText);
    return;
  }
  setBusy(false);
  resetLabel();
  showMessage(signInError, result.message);
};

const handleLogIn = async (event: SubmitEvent) => {
  event.preventDefault();
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  const isEmailValid = EMAIL_PATTERN.test(email);
  emailInput.setAttribute('aria-invalid', String(!isEmailValid));
  passwordInput.setAttribute('aria-invalid', String(password.length === 0));
  if (!isEmailValid) {
    showMessage(signInError, 'Enter an email address like name@example.com.');
    emailInput.focus();
    return;
  }
  if (password.length === 0) {
    showMessage(signInError, 'Enter your password.');
    passwordInput.focus();
    return;
  }
  setBusy(true);
  logInButton.textContent = 'Logging in…';
  showMessage(signInError, null);
  const result = await askBackground<SignInResult>({ type: 'dunkey/log-in', email, password });
  finishSignIn(result, () => {
    logInButton.textContent = 'Log in';
  });
};

const handleGoogle = async () => {
  setBusy(true);
  googleButton.textContent = 'Opening Google…';
  showMessage(signInError, null);
  const result = await askBackground<SignInResult>({ type: 'dunkey/sign-in-google' });
  finishSignIn(result, () => {
    googleButton.textContent = 'Continue with Google';
  });
};

const handleSignOut = async () => {
  signOutButton.disabled = true;
  await askBackground({ type: 'dunkey/sign-out' });
  signOutButton.disabled = false;
  renderSignedOut(null, []);
};

const start = async () => {
  if (new URLSearchParams(location.search).get('view') === 'tab') document.body.classList.add('is-tab');
  logInForm.addEventListener('submit', (event) => void handleLogIn(event));
  googleButton.addEventListener('click', () => void handleGoogle());
  signOutButton.addEventListener('click', () => void handleSignOut());
  floatingToggle.addEventListener('change', () => void writeFloatingButtonEnabled(floatingToggle.checked));

  const state = await askBackground<PopupState>({ type: 'dunkey/get-state' });
  isGoogleAvailable = state.isGoogleAvailable;
  if (state.user) renderSignedIn(state.user, null);
  else renderSignedOut(state.pendingText, state.missingConfig);
};

void start();
