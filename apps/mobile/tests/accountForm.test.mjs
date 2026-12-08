import assert from 'node:assert/strict';
import { test } from 'node:test';

import { accountErrorMessage, isEmailAddress, isEmailSignatureValid, validateAccountForm, validatePasswordChange } from '../src/utils/accountForm.ts';
import { translatorFor } from './helpers/translator.mjs';

const t = translatorFor('en');

const form = (overrides = {}) => ({ mode: 'sign-up', name: 'Sara', email: 'sara@example.com', password: 'longenough', ...overrides });

test('validateAccountForm accepts a complete form', () => {
  assert.equal(validateAccountForm(form(), t), null);
  assert.equal(validateAccountForm(form({ mode: 'log-in', name: '' }), t), null);
});

test('validateAccountForm asks for a real email address', () => {
  assert.deepEqual(validateAccountForm(form({ email: 'sara' }), t), { field: 'email', message: 'Enter an email address like name@example.com.' });
  assert.equal(validateAccountForm(form({ email: 'sara@example' }), t)?.field, 'email');
  assert.equal(validateAccountForm(form({ email: '  sara@example.com  ' }), t), null);
});

test('validateAccountForm wants 8 characters for a new password, any password to log in', () => {
  assert.deepEqual(validateAccountForm(form({ password: 'short' }), t), { field: 'password', message: 'Use at least 8 characters.' });
  assert.equal(validateAccountForm(form({ mode: 'log-in', password: 'short' }), t), null);
  assert.deepEqual(validateAccountForm(form({ mode: 'log-in', password: '' }), t), { field: 'password', message: 'Enter your password.' });
});

test('validateAccountForm keeps names short, and only when signing up', () => {
  assert.deepEqual(validateAccountForm(form({ name: 'x'.repeat(200) }), t), { field: 'name', message: 'Keep your name under 128 characters.' });
  assert.equal(validateAccountForm(form({ mode: 'log-in', name: 'x'.repeat(200) }), t), null);
});

test('validateAccountForm speaks the language of the translator it is given', () => {
  assert.equal(validateAccountForm(form({ password: 'short' }), translatorFor('fr'))?.message, 'Utilise au moins 8 caractères.');
  assert.equal(validateAccountForm(form({ password: 'short' }), translatorFor('ar'))?.message, 'استخدم 8 أحرف على الأقل.');
});

test('accountErrorMessage explains known Appwrite errors and falls back otherwise', () => {
  assert.equal(accountErrorMessage('user_invalid_credentials', 401, 'x', t), 'Wrong email or password.');
  assert.match(accountErrorMessage('user_already_exists', 409, 'x', t), /already exists/);
  assert.match(accountErrorMessage(undefined, 429, 'x', t), /Too many tries/);
  assert.equal(accountErrorMessage('something_new', 500, 'Try again.', t), 'Try again.');
});

test('isEmailSignatureValid accepts the account email whatever the case and spaces', () => {
  assert.equal(isEmailSignatureValid('  Sara@Example.com ', 'sara@example.com'), true);
});

test('isEmailSignatureValid refuses another email, an empty one, or a missing account email', () => {
  assert.equal(isEmailSignatureValid('sara@example.org', 'sara@example.com'), false);
  assert.equal(isEmailSignatureValid('', 'sara@example.com'), false);
  assert.equal(isEmailSignatureValid('sara@example.com', null), false);
});

test('isEmailAddress checks the shape of an email', () => {
  assert.equal(isEmailAddress(' sara@example.com '), true);
  assert.equal(isEmailAddress('sara@example'), false);
});

test('validatePasswordChange wants the current password and a new one of 8 characters or more', () => {
  assert.equal(validatePasswordChange('', 'longenough', t), 'Enter your current password.');
  assert.equal(validatePasswordChange('old-password', 'short', t), 'Use at least 8 characters for the new password.');
  assert.equal(validatePasswordChange('same-password', 'same-password', t), 'The new password is the same as the current one.');
  assert.equal(validatePasswordChange('old-password', 'new-password', t), null);
});
