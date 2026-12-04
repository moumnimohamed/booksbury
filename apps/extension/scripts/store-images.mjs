// Renders the Chrome Web Store images from store/*.html with headless Chrome,
// into release/store-images/. The pages use the built extension (dist/), so run
// `npm run build` first.
//
//   npm run store-images         (CHROME_PATH=... to use another Chrome)
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'release', 'store-images');
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].filter(Boolean);

const IMAGES = [
  { page: 'screenshot-select.html', file: 'screenshot-1-select.png', width: 1280, height: 800 },
  { page: 'screenshot-popup.html', file: 'screenshot-2-popup.png', width: 1280, height: 800 },
  { page: 'promo-small.html', file: 'promo-small-440x280.png', width: 440, height: 280 },
  { page: 'promo-marquee.html', file: 'promo-marquee-1400x560.png', width: 1400, height: 560 },
];

const chrome = CHROME_CANDIDATES.find((path) => existsSync(path));
if (!chrome) throw new Error('Chrome not found: set CHROME_PATH.');
if (!existsSync(join(ROOT, 'dist', 'popup.css'))) throw new Error('dist/ is missing: run `npm run build` first.');

mkdirSync(OUT, { recursive: true });
// The store icon is the extension's own 128 px icon.
copyFileSync(join(ROOT, 'static', 'icons', 'icon128.png'), join(OUT, 'store-icon-128x128.png'));
for (const image of IMAGES) {
  const out = join(OUT, image.file);
  execFileSync(chrome, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    // The store pages are light, whatever the theme of this computer.
    '--blink-settings=preferredColorScheme=1',
    '--force-device-scale-factor=1',
    // The pages load dist/ files next to them, from file:// URLs.
    '--allow-file-access-from-files',
    `--window-size=${image.width},${image.height}`,
    '--virtual-time-budget=2000',
    `--screenshot=${out}`,
    pathToFileURL(join(ROOT, 'store', image.page)).href,
  ]);
  console.log(`${out} (${image.width}x${image.height})`);
}
