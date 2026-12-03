import assert from 'node:assert/strict';
import { test } from 'node:test';

import { accountErrorMessage, validateAccountForm } from '../src/utils/accountForm.ts';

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
