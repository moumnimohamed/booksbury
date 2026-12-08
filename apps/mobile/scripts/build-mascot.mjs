// Builds the picture of Dunkey used in the app (assets/mascot/dunkey.png) from
// his drawing on a white sheet (assets/mascot/dunkey-source.png): the white
// around him becomes transparent, so he sits on any surface, and the picture
// is cut to a square around him. The white inside his outline stays.
//
//   node scripts/build-mascot.mjs            (rebuilds from dunkey-source.png)
//   node scripts/build-mascot.mjs new.png    (takes a new drawing as the source first)
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { PNG } = createRequire(import.meta.url)('pngjs');

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'mascot');
const SOURCE = join(DIR, 'dunkey-source.png');
const OUT = join(DIR, 'dunkey.png');
/** A pixel this light is paper, not drawing. */
const PAPER = 236;
/** Empty room kept around the drawing, as a part of its height. */
const PADDING = 0.03;

mkdirSync(DIR, { recursive: true });
if (process.argv[2]) copyFileSync(process.argv[2], SOURCE);
const sheet = PNG.sync.read(readFileSync(SOURCE));
const { width, height, data } = sheet;

const lightness = (pixel) => Math.min(data[pixel * 4], data[pixel * 4 + 1], data[pixel * 4 + 2]);

// The paper is the light area connected to the edge of the sheet. Light areas
// closed in by the outline (the face, the eyes) are part of the drawing.
const isPaper = new Uint8Array(width * height);
const queue = [];
const visit = (x, y) => {
  if (x < 0 || y < 0 || x >= width || y >= height) return;
  const pixel = y * width + x;
  if (isPaper[pixel] || lightness(pixel) < PAPER) return;
  isPaper[pixel] = 1;
  queue.push(pixel);
};
for (let x = 0; x < width; x++) {
  visit(x, 0);
  visit(x, height - 1);
}
for (let y = 0; y < height; y++) {
  visit(0, y);
  visit(width - 1, y);
}
while (queue.length > 0) {
  const pixel = queue.pop();
  const x = pixel % width;
  const y = (pixel - x) / width;
  visit(x + 1, y);
  visit(x - 1, y);
  visit(x, y + 1);
  visit(x, y - 1);
}

const touchesPaper = (x, y) => {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < width && ny < height && isPaper[ny * width + nx]) return true;
    }
  }
  return false;
};

const cut = new PNG({ width, height });
let left = width;
let top = height;
let right = 0;
let bottom = 0;
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const pixel = y * width + x;
    const at = pixel * 4;
    if (isPaper[pixel]) continue;
    if (touchesPaper(x, y)) {
      // The soft edge of a line was blended with the white paper: it becomes black
      // at the matching opacity, so it blends the same way with any surface.
      cut.data[at + 3] = 255 - lightness(pixel);
    } else {
      cut.data[at] = data[at];
      cut.data[at + 1] = data[at + 1];
      cut.data[at + 2] = data[at + 2];
      cut.data[at + 3] = 255;
    }
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
}

const drawingSide = Math.max(right - left, bottom - top) + 1;
const side = Math.round(drawingSide * (1 + 2 * PADDING));
const offsetX = Math.round((left + right + 1) / 2 - side / 2);
const offsetY = Math.round((top + bottom + 1) / 2 - side / 2);
const square = new PNG({ width: side, height: side });
for (let y = 0; y < side; y++) {
  for (let x = 0; x < side; x++) {
    const sx = x + offsetX;
    const sy = y + offsetY;
    if (sx < 0 || sy < 0 || sx >= width || sy >= height) continue;
    cut.data.copy(square.data, (y * side + x) * 4, (sy * width + sx) * 4, (sy * width + sx) * 4 + 4);
  }
}

const png = PNG.sync.write(square);
writeFileSync(OUT, png);
console.log(`${OUT} (${side}x${side}, ${Math.round(png.length / 1024)} KB)`);
