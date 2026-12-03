// Draws the toolbar and store icons: Dunkey's head on a hard yellow rounded square.
// Run with `npm run icons`. The PNGs are committed in static/icons/.
//
// Same approach as scripts/generate-app-icons.mjs at the repo root: the mascot's
// shapes (viewBox 0 0 120 120) are rasterised by hand and written with zlib, so no
// image library is needed.
import { Buffer } from 'node:buffer';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateSync } from 'node:zlib';

const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'static', 'icons');
const SIZES = [16, 32, 48, 128];
/** Samples per pixel side. Small icons need many for clean edges. */
const SAMPLES = 6;

const YELLOW = [255, 204, 0];
const art = {
  coat: [154, 149, 140],
  coatDark: [127, 122, 113],
  muzzle: [243, 233, 210],
  innerEar: [231, 201, 181],
  ink: [31, 27, 20],
  white: [255, 255, 255],
};

const EAR_TILT = 12;

const ellipse = (cx, cy, rx, ry, color, rotation = 0, pivot = [cx, cy]) => ({ kind: 'ellipse', cx, cy, rx, ry, color, rotation, pivot });
const stroke = (points, width, color) => ({ kind: 'stroke', points, width, color });
const polygon = (points, color) => ({ kind: 'polygon', points, color });

const quadratic = ([x0, y0], [cx, cy], [x1, y1], steps = 24) =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const u = 1 - t;
    return [u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1];
  });

const FEZ = [
  [47, 36],
  [51, 17],
  [69, 17],
  [73, 36],
];

/**
 * Back to front. On yellow the fez needs its ink outline. Below 32 px the
 * nostrils, tassel and mouth are left out: they would only be noise.
 */
const dunkey = (size) => {
  const isTiny = size < 32;
  return [
    ellipse(42, 24, 9, 24, art.coat, -EAR_TILT, [42, 46]),
    ellipse(42, 26, 4.5, 16, art.innerEar, -EAR_TILT, [42, 46]),
    ellipse(78, 24, 9, 24, art.coat, EAR_TILT, [78, 46]),
    ellipse(78, 26, 4.5, 16, art.innerEar, EAR_TILT, [78, 46]),
    ellipse(60, 68, 31, 36, art.coat),
    ellipse(60, 90, 25, 19, art.muzzle),
    ...(isTiny ? [] : [ellipse(52, 87, 2.4, 2.4, art.coatDark), ellipse(68, 87, 2.4, 2.4, art.coatDark)]),
    polygon(FEZ, YELLOW),
    stroke([...FEZ, FEZ[0]], isTiny ? 5 : 3, art.ink),
    ...(isTiny
      ? []
      : [
          stroke(
            [
              [60, 17],
              [75, 23],
            ],
            2.4,
            art.ink,
          ),
          ellipse(76, 25, 2.8, 2.8, art.ink),
        ]),
    ellipse(47, 62, isTiny ? 8 : 6, isTiny ? 8.5 : 6.5, art.white),
    ellipse(73, 62, isTiny ? 8 : 6, isTiny ? 8.5 : 6.5, art.white),
    ellipse(47.5, 62.5, isTiny ? 4.6 : 3.4, isTiny ? 4.6 : 3.4, art.ink),
    ellipse(73.5, 62.5, isTiny ? 4.6 : 3.4, isTiny ? 4.6 : 3.4, art.ink),
    ...(isTiny ? [] : [stroke(quadratic([50, 95], [60, 104], [70, 95]), 2.6, art.ink)]),
  ].reverse();
};

/** The drawing spans about y 0..109 of its 120 box. */
const ART_CENTER = [60, 54.5];
const ART_HEIGHT = 109;

const distanceToSegment = (x, y, [ax, ay], [bx, by]) => {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / lengthSquared));
  return Math.hypot(x - (ax + t * dx), y - (ay + t * dy));
};

const covers = (shape, x, y) => {
  if (shape.kind === 'ellipse') {
    const angle = (-shape.rotation * Math.PI) / 180;
    const [px, py] = shape.pivot;
    const rx = px + (x - px) * Math.cos(angle) - (y - py) * Math.sin(angle);
    const ry = py + (x - px) * Math.sin(angle) + (y - py) * Math.cos(angle);
    return ((rx - shape.cx) / shape.rx) ** 2 + ((ry - shape.cy) / shape.ry) ** 2 <= 1;
  }
  if (shape.kind === 'stroke') {
    for (let i = 0; i < shape.points.length - 1; i++) {
      if (distanceToSegment(x, y, shape.points[i], shape.points[i + 1]) <= shape.width / 2) return true;
    }
    return false;
  }
  let isInside = false;
  for (let i = 0, j = shape.points.length - 1; i < shape.points.length; j = i++) {
    const [xi, yi] = shape.points[i];
    const [xj, yj] = shape.points[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) isInside = !isInside;
  }
  return isInside;
};

/** Inside a square of side `size` with rounded corners of `radius`. */
const insideRoundedSquare = (x, y, size, radius) => {
  const cx = Math.min(Math.max(x, radius), size - radius);
  const cy = Math.min(Math.max(y, radius), size - radius);
  return Math.hypot(x - cx, y - cy) <= radius;
};

const render = (size) => {
  const shapes = dunkey(size);
  const radius = size * 0.22;
  const artHeight = size * 0.84;
  const scale = artHeight / ART_HEIGHT;
  const pixels = Buffer.alloc(size * size * 4);

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let red = 0;
      let green = 0;
      let blue = 0;
      let alpha = 0;
      for (let sy = 0; sy < SAMPLES; sy++) {
        for (let sx = 0; sx < SAMPLES; sx++) {
          const x = px + (sx + 0.5) / SAMPLES;
          const y = py + (sy + 0.5) / SAMPLES;
          if (!insideRoundedSquare(x, y, size, radius)) continue;
          const artX = (x - size / 2) / scale + ART_CENTER[0];
          const artY = (y - size / 2) / scale + ART_CENTER[1];
          const color = shapes.find((shape) => covers(shape, artX, artY))?.color ?? YELLOW;
          red += color[0];
          green += color[1];
          blue += color[2];
          alpha += 1;
        }
      }
      const offset = (py * size + px) * 4;
      if (alpha > 0) {
        pixels[offset] = Math.round(red / alpha);
        pixels[offset + 1] = Math.round(green / alpha);
        pixels[offset + 2] = Math.round(blue / alpha);
        pixels[offset + 3] = Math.round((alpha / (SAMPLES * SAMPLES)) * 255);
      }
    }
  }
  return pixels;
};

const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, checksum]);
};

const writePng = (path, size, pixels) => {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bits per channel
  header[9] = 6; // RGBA
  const rows = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    pixels.copy(rows, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  writeFileSync(path, Buffer.concat([signature, chunk('IHDR', header), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
  console.log('wrote', path);
};

mkdirSync(OUT_DIR, { recursive: true });
for (const size of SIZES) writePng(join(OUT_DIR, `icon${size}.png`), size, render(size));
