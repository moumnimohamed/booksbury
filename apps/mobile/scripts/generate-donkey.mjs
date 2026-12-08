#!/usr/bin/env node
/**
 * Donkey mascot sprite-sheet generator.
 *
 * Draws the donkey as vector art, morphs the head from "turned left" to
 * "turned right", and writes one PNG sprite sheet per mood.
 *
 * Each sheet has 24 frames: 12 head-turn frames with eyes open, followed by
 * the same 12 frames with eyes closed (for the blink).
 *
 *   Layout: 6 columns x 4 rows, 600 x 600 px cells, transparent background.
 *   Rows 0-1: frames 0..11, eyes open   (0 = fully left, 11 = fully right)
 *   Rows 2-3: frames 0..11, eyes closed
 *
 * Usage:
 *   npm install --save-dev sharp
 *   node generate-donkey.mjs                      # every mood
 *   node generate-donkey.mjs happy sad            # only these moods
 *   node generate-donkey.mjs --out assets/donkey  # choose the output folder
 *   node generate-donkey.mjs --list               # print the mood names
 *
 * To add a mood, add an entry to MOODS below and run the script again.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const FRAMES = 12; // head-turn frames per row set
const COLUMNS = 6;
const CELL = 600; // px per cell in the PNG
const GRID = 1000; // drawing units per cell

const INK = '#000';
const PAPER = '#fff';
const SHADOW = '#c9c9c9';

/* ------------------------------------------------------------------ */
/* Moods                                                               */
/* ------------------------------------------------------------------ */
/**
 * eyes:   'open' | 'wide' | 'half' | 'happy' | 'angry'
 * pupil:  [dx, dy] extra pupil offset in drawing units (keep dx at 0)
 * mouth:  'smile' | 'big' | 'flat' | 'frown' | 'tiny' | 'wavy' | 'grump'
 * ears:   degrees each ear leans outward (0 = upright, 88 = drooping)
 * brows:  'sad' | undefined
 * extras: names of props drawn around the head (see EXTRAS)
 *
 * Keep moods left-right symmetric: frames for the left turn are mirrored
 * copies of the right turn, so a wink would switch sides mid-turn.
 */
const MOODS = {
  neutral: { mouth: 'smile' },
  happy: { mouth: 'big', extras: ['sparkles'] },
  celebrate: { eyes: 'happy', mouth: 'big', ears: 12, extras: ['confetti'] },
  oops: { eyes: 'wide', mouth: 'wavy', ears: 24, extras: ['sweat'] },
  thinking: { pupil: [0, -24], mouth: 'flat', extras: ['question'] },
  sleepy: { eyes: 'half', mouth: 'tiny', ears: 38, extras: ['zzz'] },
  sad: { pupil: [0, 16], mouth: 'frown', ears: 88, brows: 'sad' },
  grumpy: { eyes: 'angry', mouth: 'grump', ears: 70, extras: ['anger'] },
};

/* ------------------------------------------------------------------ */
/* Artwork                                                             */
/* ------------------------------------------------------------------ */
const GROUP = `<g fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round">`;

// Head facing the viewer.
const FRONT = {
  neck: ['M410 700 L372 830', 'M590 700 L628 830'],
  earPivot: [[432, 352], [568, 352]],
  ear: [
    'M398 378 C322 310 282 190 318 104 C392 150 446 262 456 350 Z',
    'M602 378 C678 310 718 190 682 104 C608 150 554 262 544 350 Z',
  ],
  earInner: [
    'M404 332 C358 284 334 214 342 158 C384 200 418 262 428 318 Z',
    'M596 332 C642 284 666 214 658 158 C616 200 582 262 572 318 Z',
  ],
  shadow: [500, 650, 150, 108],
  head: 'M388 420 C388 300 612 300 612 420 L632 620 L368 620 Z',
  maneShadow: [[452, 350, 40], [500, 362, 48], [548, 350, 40], [440, 356, 30]],
  mane: [[452, 330, 42], [500, 306, 50], [548, 330, 42], [500, 344, 46], [452, 334, 34]],
  muzzle: [500, 632, 150, 108],
  nostrils: [[452, 618, 11, 17], [548, 618, 11, 17]],
};

// Head turned to the right of the screen. Same structure as FRONT, so the
// numbers can be blended one by one.
const SIDE = {
  neck: ['M440 640 L360 830', 'M566 700 L590 830'],
  earPivot: [[442, 354], [574, 350]],
  ear: [
    'M410 380 C330 318 282 200 312 110 C390 152 450 262 464 350 Z',
    'M592 374 C650 312 680 200 654 116 C594 160 556 262 550 350 Z',
  ],
  earInner: [
    'M414 334 C366 288 338 220 342 164 C386 204 424 264 436 320 Z',
    'M590 330 C624 284 642 222 636 172 C604 208 582 262 576 318 Z',
  ],
  shadow: [534, 650, 142, 106],
  head: 'M392 420 C392 300 624 300 624 420 L650 620 L428 620 Z',
  maneShadow: [[432, 352, 40], [480, 364, 48], [528, 350, 38], [404, 404, 30]],
  mane: [[430, 332, 42], [478, 306, 50], [528, 328, 40], [478, 344, 46], [396, 384, 34]],
  muzzle: [552, 632, 142, 106],
  nostrils: [[548, 618, 11, 17], [632, 618, 9, 16]],
};

// Eyes: centre x, ring radius, pupil radius, and how far the pupil shifts so
// the donkey keeps looking at the viewer while the head turns.
const EYES_FRONT = [
  { cx: 424, r: 56, pupil: 15, gaze: 0 },
  { cx: 576, r: 56, pupil: 15, gaze: 0 },
];
const EYES_SIDE = [
  { cx: 474, r: 56, pupil: 15, gaze: -16 },
  { cx: 612, r: 48, pupil: 13, gaze: -12 },
];
const EYE_Y = 462;

function bodySvg(pose, earLean) {
  const circle = ([cx, cy, r]) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`;
  const ellipse = ([cx, cy, rx, ry], attrs) =>
    `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" ${attrs}/>`;
  const ear = (i) => {
    const angle = (i === 0 ? -1 : 1) * earLean;
    const [px, py] = pose.earPivot[i];
    return (
      `<g transform="rotate(${angle} ${px} ${py})">` +
      `<path d="${pose.ear[i]}" fill="${PAPER}"/>` +
      `<path d="${pose.earInner[i]}" fill="${INK}" stroke="none"/></g>`
    );
  };
  return (
    `<path d="${pose.neck[0]}"/><path d="${pose.neck[1]}"/>` +
    ear(0) +
    ear(1) +
    ellipse(pose.shadow, `fill="${SHADOW}" stroke="none"`) +
    `<path d="${pose.head}" fill="${PAPER}"/>` +
    `<g fill="${SHADOW}" stroke="none">${pose.maneShadow.map(circle).join('')}</g>` +
    `<g fill="${INK}" stroke="none">${pose.mane.map(circle).join('')}</g>` +
    ellipse(pose.muzzle, `fill="${PAPER}"`) +
    pose.nostrils.map((n) => ellipse(n, `fill="${INK}" stroke="none"`)).join('')
  );
}

const lerp = (a, b, u) => a + (b - a) * u;
const f1 = (n) => Number(n.toFixed(1));

// Blend two SVG strings that differ only in their numbers.
const TOKEN = /#[0-9a-f]+|\d+(?:\.\d+)?/g;
function blendSvg(a, b, u) {
  const from = a.match(TOKEN);
  const to = b.match(TOKEN);
  if (from.length !== to.length || a.replace(TOKEN, '@') !== b.replace(TOKEN, '@')) {
    throw new Error('FRONT and SIDE artwork must have the same structure');
  }
  let i = 0;
  return a.replace(TOKEN, () => {
    const x = from[i];
    const y = to[i];
    i += 1;
    return x === y ? x : String(f1(lerp(Number(x), Number(y), u)));
  });
}

function mouthSvg(kind, mx, w) {
  switch (kind) {
    case 'big':
      return (
        `<path d="M${f1(mx - w - 6)} 668 Q${f1(mx)} 752 ${f1(mx + w + 6)} 668 Z" fill="${INK}"/>` +
        `<path d="M${f1(mx - 24)} 706 Q${f1(mx)} 690 ${f1(mx + 24)} 706 Q${f1(mx)} 730 ${f1(mx - 24)} 706 Z" fill="${SHADOW}" stroke="none"/>`
      );
    case 'flat':
      return `<path d="M${f1(mx - 36)} 690 L${f1(mx + 36)} 690"/>`;
    case 'frown':
      return `<path d="M${f1(mx - 44)} 702 Q${f1(mx)} 670 ${f1(mx + 44)} 702"/>`;
    case 'grump':
      return `<path d="M${f1(mx - 42)} 702 Q${f1(mx)} 682 ${f1(mx + 42)} 702"/>`;
    case 'tiny':
      return `<path d="M${f1(mx - 20)} 686 Q${f1(mx)} 698 ${f1(mx + 20)} 686"/>`;
    case 'wavy':
      return `<path d="M${f1(mx - 42)} 690 q14 -16 28 0 t28 0 t28 0"/>`;
    case 'smile':
    default:
      return `<path d="M${f1(mx - w)} 678 Q${f1(mx)} 712 ${f1(mx + w)} 678"/>`;
  }
}

function eyeSvg(eye, index, mood, closed, clamp) {
  const { cx, r, pupil, gaze } = eye;
  const cy = EYE_Y;
  const inner = index === 0 ? 1 : -1; // direction toward the nose
  const [dx, dy] = mood.pupil ?? [0, 0];
  const kind = mood.eyes ?? 'open';
  const a = Math.max(cx - 0.7 * r, clamp[0]);
  const b = Math.min(cx + 0.7 * r, clamp[1]);
  const mid = (a + b) / 2;
  let svg = '';

  if (closed && kind !== 'happy') {
    svg += `<path d="M${f1(a)} ${cy - 4} Q${f1(mid)} ${f1(cy + 0.7 * r)} ${f1(b)} ${cy - 4}"/>`;
  } else if (kind === 'happy') {
    svg += `<path d="M${f1(a)} ${cy + 14} Q${f1(mid)} ${f1(cy - 0.6 * r)} ${f1(b)} ${cy + 14}"/>`;
  } else {
    const ring = kind === 'wide' ? r + 5 : r;
    const dot = kind === 'wide' ? pupil - 5 : pupil;
    const drop = kind === 'half' ? 16 : 0;
    svg += `<circle cx="${f1(cx)}" cy="${cy}" r="${f1(ring)}" fill="${PAPER}"/>`;
    svg += `<circle cx="${f1(cx + gaze + dx)}" cy="${cy + dy + drop}" r="${f1(dot)}" fill="${INK}" stroke="none"/>`;
    if (kind === 'half') {
      svg += `<path d="M${f1(cx - r)} ${cy} A${f1(r)} ${f1(r)} 0 0 1 ${f1(cx + r)} ${cy} Z" fill="${PAPER}"/>`;
    }
  }

  if (kind === 'angry') {
    svg +=
      `<path d="M${f1(cx - inner * 0.95 * r)} ${f1(cy - r - 10)} L${f1(cx + inner * 0.8 * r)} ${f1(cy - 0.4 * r)}" stroke-width="18"/>`;
  }
  if (mood.brows === 'sad') {
    svg +=
      `<path d="M${f1(cx - inner * 0.75 * r)} ${f1(cy - r - 2)} L${f1(cx + inner * 0.5 * r)} ${f1(cy - r - 24)}"/>`;
  }
  return svg;
}

/* Props drawn around the head. They do not turn with it. */
const sparkle = (x, y, s) =>
  `<path d="M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s} Z" fill="${INK}" stroke="none"/>`;
const zed = (x, y, s) => `<path d="M${x} ${y} L${x + s} ${y} L${x} ${y + s} L${x + s} ${y + s}"/>`;
const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="none"/>`;

const EXTRAS = {
  sparkles: sparkle(800, 250, 34) + sparkle(866, 334, 18) + sparkle(190, 300, 22),
  confetti:
    sparkle(220, 300, 26) + sparkle(800, 250, 34) + sparkle(830, 520, 20) + sparkle(180, 560, 18) +
    dot(270, 170, 12, SHADOW) + dot(860, 180, 10, INK) + dot(870, 400, 12, SHADOW) +
    '<path d="M140 420 L176 404 M846 650 L876 672 M206 690 L180 716"/>',
  question:
    '<path d="M786 194 C786 130 876 130 876 196 C876 242 830 242 830 290" stroke-width="14"/>' +
    dot(830, 332, 10, INK),
  zzz: zed(700, 96, 54) + zed(780, 44, 38) + zed(844, 10, 24),
  sweat: `<path d="M770 300 C750 340 744 356 770 372 C796 356 790 340 770 300 Z" fill="${SHADOW}"/>`,
  anger:
    '<g transform="translate(800 230)" stroke-width="12">' +
    '<path d="M-34 -12 Q-12 -12 -12 -34 M12 -34 Q12 -12 34 -12 M34 12 Q12 12 12 34 M-12 34 Q-12 12 -34 12"/></g>',
};

/** One frame. turn runs from -1 (fully left) to 1 (fully right). */
function frameSvg(mood, turn, closed) {
  const u = Math.abs(turn);
  const lean = mood.ears ?? 0;
  let art = blendSvg(bodySvg(FRONT, lean), bodySvg(SIDE, lean), u);

  art += mouthSvg(mood.mouth ?? 'smile', lerp(500, 587, u), lerp(48, 51, u));

  const clamp = [lerp(410, 416, u), lerp(590, 610, u)];
  EYES_FRONT.forEach((front, i) => {
    const side = EYES_SIDE[i];
    const eye = {
      cx: lerp(front.cx, side.cx, u),
      r: lerp(front.r, side.r, u),
      pupil: lerp(front.pupil, side.pupil, u),
      gaze: lerp(front.gaze, side.gaze, u),
    };
    art += eyeSvg(eye, i, mood, closed, clamp);
  });

  // The left turn is the right turn mirrored.
  const head =
    turn < 0
      ? `${GROUP}<g transform="translate(${GRID} 0) scale(-1 1)">${art}</g></g>`
      : `${GROUP}${art}</g>`;
  const extras = (mood.extras ?? []).map((name) => EXTRAS[name] ?? '').join('');
  return head + (extras ? `${GROUP}${extras}</g>` : '');
}

function sheetSvg(mood) {
  const rows = Math.ceil((FRAMES * 2) / COLUMNS);
  let svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${COLUMNS * CELL}" height="${rows * CELL}" ` +
    `viewBox="0 0 ${COLUMNS * GRID} ${rows * GRID}">`;
  for (let closed = 0; closed < 2; closed += 1) {
    for (let i = 0; i < FRAMES; i += 1) {
      const turn = -1 + (2 * i) / (FRAMES - 1);
      const k = i + closed * FRAMES;
      const x = (k % COLUMNS) * GRID;
      const y = Math.floor(k / COLUMNS) * GRID;
      svg +=
        `<svg x="${x}" y="${y}" width="${GRID}" height="${GRID}" viewBox="0 0 ${GRID} ${GRID}">` +
        frameSvg(mood, turn, closed === 1) +
        '</svg>';
    }
  }
  return `${svg}</svg>`;
}

/* ------------------------------------------------------------------ */
/* Command line                                                        */
/* ------------------------------------------------------------------ */
async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--list')) {
    console.log(Object.keys(MOODS).join('\n'));
    return;
  }
  let outDir = 'assets/donkey';
  const wanted = [];
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--out') {
      outDir = args[i + 1];
      i += 1;
    } else {
      wanted.push(args[i]);
    }
  }
  const names = wanted.length ? wanted : Object.keys(MOODS);
  const unknown = names.filter((name) => !MOODS[name]);
  if (unknown.length) {
    console.error(`Unknown mood: ${unknown.join(', ')}. Known moods: ${Object.keys(MOODS).join(', ')}`);
    process.exit(1);
  }

  fs.mkdirSync(outDir, { recursive: true });
  for (const name of names) {
    const file = path.join(outDir, `donkey-${name}.png`);
    await sharp(Buffer.from(sheetSvg(MOODS[name])), { limitInputPixels: false })
      .png({ compressionLevel: 9 })
      .toFile(file);
    console.log(`wrote ${file}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
