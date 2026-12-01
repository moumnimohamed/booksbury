import assert from 'node:assert/strict';
import { test } from 'node:test';

import { barCount, waveformBars } from '../src/utils/waveform.ts';

test('waveformBars is stable for a seed and different between seeds', () => {
  const first = waveformBars('book-1', 60);
  assert.deepEqual(waveformBars('book-1', 60), first);
  assert.notDeepEqual(waveformBars('book-2', 60), first);
});

test('waveformBars keeps every bar between the minimum and 1', () => {
  const bars = waveformBars('moby-dick', 500);
  assert.equal(bars.length, 500);
  for (const bar of bars) {
    assert.ok(bar >= 0.12 && bar <= 1, `bar ${bar} out of range`);
  }
  assert.deepEqual(waveformBars('x', 0), []);
});

test('barCount fits bars and gaps in a width', () => {
  assert.equal(barCount(100, 2, 2), 25);
  assert.equal(barCount(0, 2, 2), 0);
  assert.equal(barCount(5, 2, 2), 1);
});
