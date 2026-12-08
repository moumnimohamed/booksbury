import assert from 'node:assert/strict';
import { test } from 'node:test';

import { STREAK_MILESTONES, getDonkeyMood, isStreakMilestoneReached } from '../src/utils/donkeyMood.ts';

/** Noon local time, so the day never shifts with the time zone. */
const at = (day) => new Date(`${day}T12:00:00`).getTime();

test('getDonkeyMood is neutral when the learner studied today', () => {
  assert.equal(getDonkeyMood('2026-12-08', at('2026-12-08')), 'neutral');
});

test('getDonkeyMood is sleepy when the learner studied yesterday but not yet today', () => {
  assert.equal(getDonkeyMood('2026-12-07', at('2026-12-08')), 'sleepy');
});

test('getDonkeyMood is sad when yesterday was missed', () => {
  assert.equal(getDonkeyMood('2026-12-06', at('2026-12-08')), 'sad');
});

test('getDonkeyMood is grumpy 3 or more days after the last study', () => {
  assert.equal(getDonkeyMood('2026-12-05', at('2026-12-08')), 'grumpy');
  assert.equal(getDonkeyMood('2026-11-01', at('2026-12-08')), 'grumpy');
});

test('getDonkeyMood counts calendar days, across a month end', () => {
  assert.equal(getDonkeyMood('2026-11-30', at('2026-12-01')), 'sleepy');
  assert.equal(getDonkeyMood('2026-12-31', at('2027-01-01')), 'sleepy');
});

test('getDonkeyMood is neutral before the first study', () => {
  assert.equal(getDonkeyMood(null, at('2026-12-08')), 'neutral');
});

test('STREAK_MILESTONES are 7, 30 and 100 days', () => {
  assert.deepEqual(STREAK_MILESTONES, [7, 30, 100]);
});

test('isStreakMilestoneReached only when the session moved the streak onto a milestone', () => {
  assert.equal(isStreakMilestoneReached(6, 7), true);
  assert.equal(isStreakMilestoneReached(29, 30), true);
  assert.equal(isStreakMilestoneReached(0, 1), false);
  // A second session on the milestone day does not celebrate again.
  assert.equal(isStreakMilestoneReached(7, 7), false);
});
