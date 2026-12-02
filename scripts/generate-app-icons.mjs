// Draws the app icon (Dunkey on white) and the splash image (Dunkey on the brand yellow).
// Run with `npm run icons` after changing the mascot.
//
// The shapes mirror the "happy" mood of src/components/mascot/Dunkey.tsx
// (viewBox 0 0 120 120). They are rasterised here by hand, with no image
// library, so the project needs no extra dependency for three PNG files.
import { Buffer } from 'node:buffer';
import { writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';

const SIZE = 1024;
/** Samples per pixel side, for smooth edges. */
const SAMPLES = 3;

const YELLOW = [255, 204, 0];
const WHITE = [255, 255, 255];
const art = {
  coat: [154, 149, 140],
  coatDark: [127, 122, 113],
  muzzle: [243, 233, 210],
  innerEar: [231, 201, 181],
  fez: YELLOW,
  ink: [31, 27, 20],
  white: WHITE,
};

const EAR_TILT = 12;

const ellipse = (cx, cy, rx, ry, color, rotation = 0, pivot = [cx, cy]) => ({ kind: 'ellipse', cx, cy, rx, ry, color, rotation, pivot });
const stroke = (points, width, color) => ({ kind: 'stroke', points, width, color });
const polygon = (points, color) => ({ kind: 'polygon', points, color });

/** Points along a quadratic curve, so it can be stroked as short segments. */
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
 * Back to front. `outlineFez` draws an ink line around the fez: it is the
 * brand yellow, so on the yellow splash screen it would vanish without one.
 */
const dunkey = ({ outlineFez }) => [
  ellipse(42, 24, 9, 24, art.coat, -EAR_TILT, [42, 46]),
  ellipse(42, 26, 4.5, 16, art.innerEar, -EAR_TILT, [42, 46]),
  ellipse(78, 24, 9, 24, art.coat, EAR_TILT, [78, 46]),
  ellipse(78, 26, 4.5, 16, art.innerEar, EAR_TILT, [78, 46]),
  ellipse(60, 68, 31, 36, art.coat),
  ellipse(60, 90, 25, 19, art.muzzle),
  ellipse(52, 87, 2.4, 2.4, art.coatDark),
  ellipse(68, 87, 2.4, 2.4, art.coatDark),
  polygon(FEZ, art.fez),
  ...(outlineFez ? [stroke([...FEZ, FEZ[0]], 2, art.ink)] : []),
  stroke(
    [
      [60, 17],
      [75, 23],
    ],
    2,
    art.ink,
  ),
  ellipse(76, 25, 2.6, 2.6, art.ink),
  ellipse(47, 62, 6, 6.5, art.white),
  ellipse(73, 62, 6, 6.5, art.white),
  ellipse(47.5, 62.5, 3.4, 3.4, art.ink),
  ellipse(73.5, 62.5, 3.4, 3.4, art.ink),
  stroke(quadratic([50, 95], [60, 104], [70, 95]), 2.4, art.ink),
];

/** The drawing spans about x 26..94 and y 0..109 of its 120 box. */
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
  // Polygon: even-odd ray casting.
  let isInside = false;
  for (let i = 0, j = shape.points.length - 1; i < shape.points.length; j = i++) {
    const [xi, yi] = shape.points[i];
    const [xj, yj] = shape.points[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) isInside = !isInside;
  }
  return isInside;
};

/** RGBA pixels of Dunkey, `artHeight` pixels tall, centred on a square canvas. */
const render = ({ background, artHeight, outlineFez }) => {
  const shapes = dunkey({ outlineFez }).reverse();
  const scale = artHeight / ART_HEIGHT;
  const pixels = Buffer.alloc(SIZE * SIZE * 4);

  for (let py = 0; py < SIZE; py++) {
    for (let px = 0; px < SIZE; px++) {
      let red = 0;
      let green = 0;
      let blue = 0;
      let alpha = 0;
      for (let sy = 0; sy < SAMPLES; sy++) {
        for (let sx = 0; sx < SAMPLES; sx++) {
          const x = (px + (sx + 0.5) / SAMPLES - SIZE / 2) / scale + ART_CENTER[0];
          const y = (py + (sy + 0.5) / SAMPLES - SIZE / 2) / scale + ART_CENTER[1];
          const isNearArt = x > 20 && x < 100 && y > -4 && y < 114;
          const top = isNearArt ? shapes.find((shape) => covers(shape, x, y)) : undefined;
          const color = top?.color ?? background;
          if (!color) continue;
          red += color[0];
          green += color[1];
          blue += color[2];
          alpha += 1;
        }
      }
      const offset = (py * SIZE + px) * 4;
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

const writePng = (path, pixels) => {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(SIZE, 0);
  header.writeUInt32BE(SIZE, 4);
  header[8] = 8; // bits per channel
  header[9] = 6; // RGBA
  const rows = Buffer.alloc((SIZE * 4 + 1) * SIZE);
  for (let y = 0; y < SIZE; y++) {
    pixels.copy(rows, y * (SIZE * 4 + 1) + 1, y * SIZE * 4, (y + 1) * SIZE * 4);
  }
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  writeFileSync(path, Buffer.concat([signature, chunk('IHDR', header), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
  console.log('wrote', path);
};

// iOS and the store icon: a full white square (the system rounds the corners).
writePng('assets/images/icon.png', render({ background: WHITE, artHeight: 640, outlineFez: false }));
// Android adaptive icon: Dunkey alone, inside the centre two thirds that every mask keeps.
// The white comes from `android.adaptiveIcon.backgroundColor` in app.json.
writePng('assets/images/adaptive-icon.png', render({ background: null, artHeight: 520, outlineFez: false }));
// Splash screen: Dunkey alone, on the yellow `backgroundColor` of the splash plugin in app.json.
writePng('assets/images/splash-icon.png', render({ background: null, artHeight: 900, outlineFez: true }));
