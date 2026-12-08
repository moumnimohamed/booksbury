/**
 * Checks of the email sign-in form and plain messages for Appwrite's account
 * errors. Pure, so it is tested on its own.
 */

import type { ParseKeys, TFunction } from 'i18next';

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

/** The first problem of the form, said in the language of `t`, or `null` when it can be sent. */
export const validateAccountForm = ({ mode, name, email, password }: AccountFormInput, t: TFunction): AccountFormError | null => {
  if (mode === 'sign-up' && name.trim().length > MAX_NAME_LENGTH) {
    return { field: 'name', message: t('auth.nameTooLong', { count: MAX_NAME_LENGTH }) };
  }
  if (!EMAIL_PATTERN.test(email.trim())) return { field: 'email', message: t('auth.invalidEmail') };
  if (mode === 'sign-up' && password.length < MIN_PASSWORD_LENGTH) {
    return { field: 'password', message: t('auth.passwordTooShort', { count: MIN_PASSWORD_LENGTH }) };
  }
  if (password.length === 0) return { field: 'password', message: t('auth.enterPassword') };
  return null;
};

/** Appwrite error types (`AppwriteException.type`) with the key of a message a learner understands. */
const MESSAGE_KEYS: Record<string, ParseKeys> = {
  user_invalid_credentials: 'auth.errors.invalidCredentials',
  user_already_exists: 'auth.errors.alreadyExists',
  user_email_already_exists: 'auth.errors.alreadyExists',
  user_password_personal_data: 'auth.errors.passwordPersonalData',
  password_personal_data: 'auth.errors.passwordPersonalData',
  password_recently_used: 'auth.errors.passwordRecentlyUsed',
  user_blocked: 'auth.errors.blocked',
  user_not_found: 'auth.errors.notFound',
  general_rate_limit_exceeded: 'auth.errors.rateLimit',
  general_unknown_origin: 'auth.errors.unknownOrigin',
  project_not_found: 'auth.errors.projectNotFound',
};

/** A plain message for an Appwrite account error, in the language of `t`, or `fallback`. */
export const accountErrorMessage = (type: string | undefined, code: number | undefined, fallback: string, t: TFunction): string => {
  if (type && MESSAGE_KEYS[type]) return t(MESSAGE_KEYS[type]);
  if (code === 429) return t('auth.errors.rateLimit');
  if (code === 401) return t('auth.errors.invalidCredentials');
  if (code === 409) return t('auth.errors.alreadyExists');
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

/** The first problem of a password change, said in the language of `t`, or `null` when it can be sent. */
export const validatePasswordChange = (currentPassword: string, newPassword: string, t: TFunction): string | null => {
  if (currentPassword.length === 0) return t('account.enterCurrentPassword');
  if (newPassword.length < MIN_PASSWORD_LENGTH) return t('account.newPasswordTooShort', { count: MIN_PASSWORD_LENGTH });
  if (newPassword === currentPassword) return t('account.samePassword');
  return null;
};
