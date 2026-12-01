/**
 * Bar heights for the decorative waveform of the player.
 *
 * The bars are not the real loudness of the audio (that would mean decoding
 * the whole file). They are a pseudo-random pattern seeded by the book id, so
 * each book always gets the same shape, smoothed to look like speech.
 */

/** FNV-1a hash of a string, as an unsigned 32-bit integer. */
function hash(text: string): number {
  let value = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 0x01000193);
  }
  return value >>> 0;
}

/** Mulberry32: a small deterministic random generator returning values in [0, 1). */
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MIN_HEIGHT = 0.12;

/** Returns `count` heights between 0.12 and 1, always the same for the same seed. */
export function waveformBars(seed: string, count: number): number[] {
  if (count <= 0) return [];
  const next = random(hash(seed));
  const raw = Array.from({ length: count }, () => next());
  return raw.map((value, i) => {
    // A short moving average gives bursts that read like speech, not noise.
    const previous = raw[i - 1] ?? value;
    const following = raw[i + 1] ?? value;
    const smooth = (previous + value * 2 + following) / 4;
    // Squaring pushes most bars low with a few tall peaks.
    const shaped = smooth * smooth * 1.6;
    return Math.min(1, Math.max(MIN_HEIGHT, shaped));
  });
}

/** Number of bars of `barWidth` with `gap` between them that fit in `width`. */
export function barCount(width: number, barWidth: number, gap: number): number {
  if (width <= 0 || barWidth <= 0) return 0;
  return Math.max(0, Math.floor((width + gap) / (barWidth + gap)));
}
