// Draws the toolbar and store icons, plus the popup's mascot picture, from the
// app's sprite sheet, so the extension shows the same Dunkey as the app.
// Run with `npm run icons`. The PNGs are committed in static/.
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { frontDunkey, renderDunkey, writePng } from '../../mobile/scripts/mascot-raster.mjs';

const STATIC_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'static');
const ICON_DIR = join(STATIC_DIR, 'icons');
const SIZES = [16, 32, 48, 128];
/** The store promo shows Dunkey at up to 264 px, so 512 px stays sharp on 2x screens. */
const MASCOT_SIZE = 512;

const art = frontDunkey();
mkdirSync(ICON_DIR, { recursive: true });
for (const size of SIZES) {
  const path = join(ICON_DIR, `icon${size}.png`);
  // Without a square around it, the drawing fills the icon, with a hair of margin for the antialiasing.
  writePng(path, renderDunkey({ size, artHeight: size * 0.97, background: null, art }));
  console.log('wrote', path);
}
const mascotPath = join(STATIC_DIR, 'dunkey.png');
writePng(mascotPath, renderDunkey({ size: MASCOT_SIZE, artHeight: MASCOT_SIZE * 0.97, background: null, art }));
console.log('wrote', mascotPath);
