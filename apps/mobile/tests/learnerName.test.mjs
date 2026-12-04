import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cheer, firstNameOf, greet } from '../src/utils/learnerName.ts';

test('firstNameOf prefers the name typed in Profile', () => {
  assert.equal(firstNameOf('  Sara  ', 'Mohamed Ali'), 'Sara');
});

test('firstNameOf falls back to the first word of the account name', () => {
  assert.equal(firstNameOf('', 'Mohamed Ali'), 'Mohamed');
  assert.equal(firstNameOf('', ' Youssef '), 'Youssef');
  assert.equal(firstNameOf('', 'يوسف العلمي'), 'يوسف');
});

test('firstNameOf gives null when no name is known', () => {
  assert.equal(firstNameOf('', null), null);
  assert.equal(firstNameOf('   ', '  '), null);
});

test('cheer and greet add the name only when there is one', () => {
  assert.equal(cheer('Mzyan', 'Sara'), 'Mzyan, Sara!');
  assert.equal(cheer('Mzyan', null), 'Mzyan!');
  assert.equal(greet('Salam', 'Sara'), 'Salam Sara');
  assert.equal(greet('Salam', null), 'Salam');
});
