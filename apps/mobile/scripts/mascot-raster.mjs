// Draws Dunkey from his neutral mood sheet (assets/mascot/moods/donkey-neutral.png) into a
// square PNG: the app icon, the splash image and the Chrome extension icons
// all come from here, so they show the same Dunkey as the app.
//
// PNG files are read and written with node:zlib only, so the scripts need no
// image library. Only what the sheet uses is read: 8-bit RGBA, not interlaced.
import { Buffer } from 'node:buffer';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateSync, inflateSync } from 'node:zlib';

export const SHEET_PATH = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'mascot', 'moods', 'donkey-neutral.png');

/** Cell size and layout of the sheet (see src/components/mascot/DonkeyMascot.tsx). */
const CELL = 600;
const COLUMNS = 6;
/** Pose 5: looking straight ahead, eyes open. */
const FRONT_POSE = 5;

const paeth = (a, b, c) => {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  return pb <= pc ? b : c;
};

/** Reads an 8-bit RGBA, non-interlaced PNG into `{ width, height, data }`. */
export const readPng = (path) => {
  const file = readFileSync(path);
  const width = file.readUInt32BE(16);
  const height = file.readUInt32BE(20);
  if (file[24] !== 8 || file[25] !== 6 || file[28] !== 0) throw new Error(`${path}: only 8-bit RGBA, non-interlaced PNG files are supported`);
  const idat = [];
  for (let at = 8; at < file.length; ) {
    const length = file.readUInt32BE(at);
    const type = file.toString('ascii', at + 4, at + 8);
    if (type === 'IDAT') idat.push(file.subarray(at + 8, at + 8 + length));
    at += length + 12;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * 4;
  const data = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const value = raw[y * (stride + 1) + 1 + x];
      const left = x >= 4 ? data[y * stride + x - 4] : 0;
      const up = y > 0 ? data[(y - 1) * stride + x] : 0;
      const upLeft = x >= 4 && y > 0 ? data[(y - 1) * stride + x - 4] : 0;
      const predictor = [0, left, up, (left + up) >> 1, paeth(left, up, upLeft)][filter];
      data[y * stride + x] = (value + predictor) & 0xff;
    }
  }
  return { width, height, data };
};

const chunk = (type, data) => {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
};

/** Writes RGBA pixels as a PNG file. */
export const writePng = (path, { width, height, data }) => {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  const rows = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) data.copy(rows, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  writeFileSync(path, Buffer.concat([signature, chunk('IHDR', header), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
};

/** The front-facing frame, cropped to the drawing (no transparent margin), as premultiplied floats. */
export const frontDunkey = () => {
  const sheet = readPng(SHEET_PATH);
  const x0 = (FRONT_POSE % COLUMNS) * CELL;
  const y0 = Math.floor(FRONT_POSE / COLUMNS) * CELL;
  let left = CELL;
  let top = CELL;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < CELL; y++) {
    for (let x = 0; x < CELL; x++) {
      if (sheet.data[((y0 + y) * sheet.width + x0 + x) * 4 + 3] === 0) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  const width = right - left + 1;
  const height = bottom - top + 1;
  const data = new Float32Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = ((y0 + top + y) * sheet.width + x0 + left + x) * 4;
      const alpha = sheet.data[from + 3] / 255;
      const to = (y * width + x) * 4;
      data[to] = (sheet.data[from] / 255) * alpha;
      data[to + 1] = (sheet.data[from + 1] / 255) * alpha;
      data[to + 2] = (sheet.data[from + 2] / 255) * alpha;
      data[to + 3] = alpha;
    }
  }
  return { width, height, data };
};

/** Catmull-Rom weight: keeps lines sharper than bilinear when the drawing is scaled up. */
const cubic = (t) => {
  const x = Math.abs(t);
  if (x < 1) return 1.5 * x ** 3 - 2.5 * x ** 2 + 1;
  if (x < 2) return -0.5 * x ** 3 + 2.5 * x ** 2 - 4 * x + 2;
  return 0;
};

/** Premultiplied colour of the drawing at a point, or transparent outside it. */
const sample = (art, x, y, out) => {
  out.fill(0);
  const ix = Math.floor(x - 0.5);
  const iy = Math.floor(y - 0.5);
  for (let j = -1; j <= 2; j++) {
    const sy = iy + j;
    if (sy < 0 || sy >= art.height) continue;
    const wy = cubic(y - 0.5 - sy);
    for (let i = -1; i <= 2; i++) {
      const sx = ix + i;
      if (sx < 0 || sx >= art.width) continue;
      const weight = wy * cubic(x - 0.5 - sx);
      const at = (sy * art.width + sx) * 4;
      for (let c = 0; c < 4; c++) out[c] += art.data[at + c] * weight;
    }
  }
};

/**
 * Dunkey centred on a square of `size` px, his drawing `artHeight` px tall.
 * `background` is an [r, g, b] colour, or `null` for transparent.
 * Each pixel averages several samples, so small icons keep smooth edges.
 */
export const renderDunkey = ({ size, artHeight, background, art = frontDunkey() }) => {
  const scale = artHeight / art.height;
  const samples = Math.max(2, Math.ceil(1 / scale));
  const offsetX = (size - art.width * scale) / 2;
  const offsetY = (size - art.height * scale) / 2;
  const data = Buffer.alloc(size * size * 4);
  const point = new Float32Array(4);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const sum = [0, 0, 0, 0];
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const x = (px + (sx + 0.5) / samples - offsetX) / scale;
          const y = (py + (sy + 0.5) / samples - offsetY) / scale;
          sample(art, x, y, point);
          for (let c = 0; c < 4; c++) sum[c] += point[c];
        }
      }
      const n = samples * samples;
      const alpha = Math.min(1, Math.max(0, sum[3] / n));
      const at = (py * size + px) * 4;
      for (let c = 0; c < 3; c++) {
        const colour = alpha > 0 ? Math.min(1, Math.max(0, sum[c] / n / alpha)) : 0;
        // Over a background, mix the colour in. Transparent output keeps straight (not premultiplied) colour.
        data[at + c] = Math.round(255 * (background ? colour * alpha + (background[c] / 255) * (1 - alpha) : colour));
      }
      data[at + 3] = background ? 255 : Math.round(alpha * 255);
    }
  }
  return { width: size, height: size, data };
};
