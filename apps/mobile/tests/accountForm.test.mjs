import assert from 'node:assert/strict';
import { test } from 'node:test';

import { accountErrorMessage, isEmailAddress, isEmailSignatureValid, validateAccountForm, validatePasswordChange } from '../src/utils/accountForm.ts';

const form = (overrides = {}) => ({ mode: 'sign-up', name: 'Sara', email: 'sara@example.com', password: 'longenough', ...overrides });

test('validateAccountForm accepts a complete form', () => {
  assert.equal(validateAccountForm(form()), null);
  assert.equal(validateAccountForm(form({ mode: 'log-in', name: '' })), null);
});

test('validateAccountForm asks for a real email address', () => {
  assert.equal(validateAccountForm(form({ email: 'sara' }))?.field, 'email');
  assert.equal(validateAccountForm(form({ email: 'sara@example' }))?.field, 'email');
  assert.equal(validateAccountForm(form({ email: '  sara@example.com  ' })), null);
});

test('validateAccountForm wants 8 characters for a new password, any password to log in', () => {
  assert.equal(validateAccountForm(form({ password: 'short' }))?.field, 'password');
  assert.equal(validateAccountForm(form({ mode: 'log-in', password: 'short' })), null);
  assert.equal(validateAccountForm(form({ mode: 'log-in', password: '' }))?.field, 'password');
});

test('validateAccountForm keeps names short, and only when signing up', () => {
  assert.equal(validateAccountForm(form({ name: 'x'.repeat(200) }))?.field, 'name');
  assert.equal(validateAccountForm(form({ mode: 'log-in', name: 'x'.repeat(200) })), null);
});

test('accountErrorMessage explains known Appwrite errors and falls back otherwise', () => {
  assert.equal(accountErrorMessage('user_invalid_credentials', 401, 'x'), 'Wrong email or password.');
  assert.match(accountErrorMessage('user_already_exists', 409, 'x'), /already exists/);
  assert.match(accountErrorMessage(undefined, 429, 'x'), /Too many tries/);
  assert.equal(accountErrorMessage('something_new', 500, 'Try again.'), 'Try again.');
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
  assert.equal(validatePasswordChange('', 'longenough'), 'Enter your current password.');
  assert.match(validatePasswordChange('old-password', 'short'), /at least 8/);
  assert.match(validatePasswordChange('same-password', 'same-password'), /same/);
  assert.equal(validatePasswordChange('old-password', 'new-password'), null);
});
