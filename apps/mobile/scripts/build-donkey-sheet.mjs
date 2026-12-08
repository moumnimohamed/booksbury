// Puts the six drawings of the animated donkey (assets/mascot/donkey-frames/)
// on one sprite sheet, assets/mascot/donkey-sheet.png, in the layout that
// src/components/mascot/DonkeySprite.tsx reads: 1800 x 1200 px, cells of 600 x 600.
//
//            col 0         col 1       col 2
//   row 0    turned left   centred     turned right    (eyes open)
//   row 1    turned left   centred     turned right    (eyes closed)
//
// The drawings are only scaled from 1000 px to 600 px, never redrawn.
//
//   node scripts/build-donkey-sheet.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { PNG } = createRequire(import.meta.url)('pngjs');

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'mascot');
const CELL = 600;
const ROWS = [
  ['02_donkey_L.png', '03_donkey_C.png', '01_donkey_R.png'],
  ['02_donkey_L_blink.png', '03_donkey_C_blink.png', '01_donkey_R_blink.png'],
];

const sheet = new PNG({ width: CELL * ROWS[0].length, height: CELL * ROWS.length });

/** Draws `frame` into a cell, each sheet pixel being the average of the frame pixels it covers. */
const drawScaled = (frame, cellX, cellY) => {
  const step = frame.width / CELL;
  for (let y = 0; y < CELL; y++) {
    for (let x = 0; x < CELL; x++) {
      const sum = [0, 0, 0, 0];
      let area = 0;
      const top = y * step;
      const left = x * step;
      for (let sy = Math.floor(top); sy < Math.min(frame.height, top + step); sy++) {
        // How much of this frame pixel lies inside the sheet pixel, from 0 to 1.
        const coverY = Math.min(sy + 1, top + step) - Math.max(sy, top);
        for (let sx = Math.floor(left); sx < Math.min(frame.width, left + step); sx++) {
          const cover = coverY * (Math.min(sx + 1, left + step) - Math.max(sx, left));
          const at = (sy * frame.width + sx) * 4;
          const alpha = frame.data[at + 3] * cover;
          // Colour weighted by alpha, so transparent pixels do not darken the edges.
          sum[0] += frame.data[at] * alpha;
          sum[1] += frame.data[at + 1] * alpha;
          sum[2] += frame.data[at + 2] * alpha;
          sum[3] += alpha;
          area += cover;
        }
      }
      const at = ((cellY + y) * sheet.width + cellX + x) * 4;
      sheet.data[at] = sum[3] ? Math.round(sum[0] / sum[3]) : 0;
      sheet.data[at + 1] = sum[3] ? Math.round(sum[1] / sum[3]) : 0;
      sheet.data[at + 2] = sum[3] ? Math.round(sum[2] / sum[3]) : 0;
      sheet.data[at + 3] = Math.round(sum[3] / area);
    }
  }
};

ROWS.forEach((row, rowIndex) => {
  row.forEach((file, columnIndex) => {
    drawScaled(PNG.sync.read(readFileSync(join(DIR, 'donkey-frames', file))), columnIndex * CELL, rowIndex * CELL);
  });
});

const out = join(DIR, 'donkey-sheet.png');
const png = PNG.sync.write(sheet);
writeFileSync(out, png);
console.log(`${out} (${sheet.width}x${sheet.height}, ${Math.round(png.length / 1024)} KB)`);
