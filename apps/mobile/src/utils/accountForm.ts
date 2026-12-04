/**
 * Checks of the email sign-in form and plain messages for Appwrite's account
 * errors. Pure, so it is tested on its own.
 */

export type AccountMode = 'log-in' | 'sign-up';

export type AccountFormInput = {
  mode: AccountMode;
  name: string;
  email: string;
  password: string;
};

export type AccountFormError = { field: 'name' | 'email' | 'password'; message: string };

/** Appwrite refuses passwords shorter than this. */
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_NAME_LENGTH = 128;

/** Good enough to catch typos. Appwrite checks the address itself too. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The first problem of the form, or `null` when it can be sent. */
export const validateAccountForm = ({ mode, name, email, password }: AccountFormInput): AccountFormError | null => {
  if (mode === 'sign-up' && name.trim().length > MAX_NAME_LENGTH) {
    return { field: 'name', message: `Keep your name under ${MAX_NAME_LENGTH} characters.` };
  }
  if (!EMAIL_PATTERN.test(email.trim())) return { field: 'email', message: 'Enter an email address like name@example.com.' };
  if (mode === 'sign-up' && password.length < MIN_PASSWORD_LENGTH) {
    return { field: 'password', message: `Use at least ${MIN_PASSWORD_LENGTH} characters.` };
  }
  if (password.length === 0) return { field: 'password', message: 'Enter your password.' };
  return null;
};

/** Appwrite error types (`AppwriteException.type`) with a message a learner understands. */
const MESSAGES: Record<string, string> = {
  user_invalid_credentials: 'Wrong email or password.',
  user_already_exists: 'An account with this email already exists. Log in instead.',
  user_email_already_exists: 'An account with this email already exists. Log in instead.',
  user_password_personal_data: 'Your password is too close to your name or email. Pick another one.',
  password_personal_data: 'Your password is too close to your name or email. Pick another one.',
  password_recently_used: 'Pick a password you have not used recently.',
  user_blocked: 'This account is blocked.',
  user_not_found: 'No account with this email. Create one instead.',
  general_rate_limit_exceeded: 'Too many tries. Wait a minute, then try again.',
  general_unknown_origin: 'This app is not registered in the Appwrite project yet (Platforms).',
  project_not_found: 'The Appwrite project of this build was not found. Check the project ID.',
};

/** A plain message for an Appwrite account error, or `fallback`. */
export const accountErrorMessage = (type: string | undefined, code: number | undefined, fallback: string): string => {
  if (type && MESSAGES[type]) return MESSAGES[type];
  if (code === 429) return MESSAGES.general_rate_limit_exceeded;
  if (code === 401) return MESSAGES.user_invalid_credentials;
  if (code === 409) return MESSAGES.user_already_exists;
  return fallback;
};

/**
 * The signature before deleting an account: the learner types their email
 * again. Spaces around it and letter case do not matter.
 */
export const isEmailSignatureValid = (typed: string, accountEmail: string | null | undefined): boolean =>
  !!accountEmail && typed.trim().toLowerCase() === accountEmail.trim().toLowerCase();

/** `true` for something shaped like an email address. */
export const isEmailAddress = (email: string): boolean => EMAIL_PATTERN.test(email.trim());

/** The first problem of a password change, or `null` when it can be sent. */
export const validatePasswordChange = (currentPassword: string, newPassword: string): string | null => {
  if (currentPassword.length === 0) return 'Enter your current password.';
  if (newPassword.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters for the new password.`;
  if (newPassword === currentPassword) return 'The new password is the same as the current one.';
  return null;
};
