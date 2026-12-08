import assert from 'node:assert/strict';
import { test } from 'node:test';

import { XP, dayKey, daysBetween, levelFor, recordActivity, streakStatus } from '../src/utils/rewards.ts';

import { translatorFor } from './helpers/translator.mjs';

test('XP values match the design: 10 per review, 5 per card, 25 per chapter', () => {
  assert.deepEqual(XP, { review: 10, cardCreated: 5, chapterFinished: 25 });
});

test('levelFor starts a new learner as a Foal', () => {
  assert.deepEqual(levelFor(0), { level: 1, titleKey: 'rewards.levelFoal', xpInLevel: 0, xpForLevel: 100, progress: 0 });
});

test('levelFor moves through the named levels at their thresholds', () => {
  assert.equal(levelFor(99).titleKey, 'rewards.levelFoal');
  assert.deepEqual(levelFor(100), { level: 2, titleKey: 'rewards.levelTrotter', xpInLevel: 0, xpForLevel: 200, progress: 0 });
  assert.deepEqual(levelFor(400), { level: 3, titleKey: 'rewards.levelScholar', xpInLevel: 100, xpForLevel: 400, progress: 0.25 });
  assert.equal(levelFor(700).level, 4);
  assert.equal(levelFor(700).titleKey, 'rewards.levelCaravanLeader');
});

test('levelFor keeps counting levels after the last title', () => {
  assert.deepEqual(levelFor(1600), { level: 5, titleKey: 'rewards.levelCaravanLeader', xpInLevel: 300, xpForLevel: 600, progress: 0.5 });
});

test('levelFor gives a title that reads in every language', () => {
  const titles = { en: 'Scholar donkey', fr: 'Âne savant', ar: 'حمار مثقف' };
  for (const [language, title] of Object.entries(titles)) {
    assert.equal(translatorFor(language)(levelFor(400).titleKey), title);
  }
});

test('dayKey is the local calendar day', () => {
  assert.equal(dayKey(new Date(2026, 11, 1, 23, 59).getTime()), '2026-12-01');
  assert.equal(dayKey(new Date(2026, 0, 5, 0, 1).getTime()), '2026-01-05');
});

test('daysBetween counts whole days across months', () => {
  assert.equal(daysBetween('2026-11-30', '2026-12-01'), 1);
  assert.equal(daysBetween('2026-12-01', '2026-12-01'), 0);
  assert.equal(daysBetween('2026-12-03', '2026-12-01'), -2);
});

test('recordActivity starts a streak at one day', () => {
  assert.deepEqual(recordActivity({ streakDays: 0, lastActiveDay: null }, '2026-12-01'), { streakDays: 1, lastActiveDay: '2026-12-01' });
});

test('recordActivity counts a day once and adds the next day', () => {
  const day1 = { streakDays: 4, lastActiveDay: '2026-12-01' };
  assert.equal(recordActivity(day1, '2026-12-01'), day1);
  assert.deepEqual(recordActivity(day1, '2026-12-02'), { streakDays: 5, lastActiveDay: '2026-12-02' });
});

test('recordActivity starts again at one after a missed day', () => {
  assert.deepEqual(recordActivity({ streakDays: 9, lastActiveDay: '2026-12-01' }, '2026-12-03'), { streakDays: 1, lastActiveDay: '2026-12-03' });
});

test('streakStatus keeps the streak through the next day, then shows it as broken', () => {
  const streak = { streakDays: 6, lastActiveDay: '2026-12-01' };
  assert.deepEqual(streakStatus(streak, '2026-12-01'), { days: 6, isActiveToday: true, isBroken: false });
  assert.deepEqual(streakStatus(streak, '2026-12-02'), { days: 6, isActiveToday: false, isBroken: false });
  assert.deepEqual(streakStatus(streak, '2026-12-03'), { days: 0, isActiveToday: false, isBroken: true });
});

test('streakStatus of a learner who never started is empty, not broken', () => {
  assert.deepEqual(streakStatus({ streakDays: 0, lastActiveDay: null }, '2026-12-01'), { days: 0, isActiveToday: false, isBroken: false });
});
