// Opens a separate Chrome window, with its own test profile in
// apps/extension/.chrome-profile, and the built extension (dist/) loaded in it.
// For machines where "Load unpacked" is hard to reach. Chrome 137+ ignores
// --load-extension, so the extension is loaded through the DevTools protocol
// (Extensions.loadUnpacked), which Chrome allows over --remote-debugging-pipe with
// --enable-unsafe-extension-debugging. The window stays open while this script runs.
//
//   npm run build && npm run chrome
//
// Set CHROME_PATH when Chrome is not in the usual place.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const EXTENSION = join(ROOT, 'dist');
const PROFILE = join(ROOT, '.chrome-profile');
const START_PAGE = 'https://en.wikipedia.org/wiki/Palestine';

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].filter(Boolean);

const chromePath = CHROME_CANDIDATES.find((path) => existsSync(path));
if (!chromePath) {
  console.error('Chrome was not found. Set CHROME_PATH to chrome.exe.');
  process.exit(1);
}
if (!existsSync(join(EXTENSION, 'manifest.json'))) {
  console.error('dist/ is empty. Run npm run build first.');
  process.exit(1);
}

const chrome = spawn(
  chromePath,
  [`--user-data-dir=${PROFILE}`, '--remote-debugging-pipe', '--enable-unsafe-extension-debugging', '--no-first-run', '--no-default-browser-check', START_PAGE],
  // Chrome reads DevTools messages on fd 3 and writes on fd 4, each ending with a NUL.
  { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] },
);

const toChrome = chrome.stdio[3];
const fromChrome = chrome.stdio[4];
let buffer = '';
let nextId = 1;
const waiting = new Map();

fromChrome.on('data', (chunk) => {
  buffer += chunk.toString('utf8');
  for (let end = buffer.indexOf('\0'); end >= 0; end = buffer.indexOf('\0')) {
    const message = JSON.parse(buffer.slice(0, end));
    buffer = buffer.slice(end + 1);
    waiting.get(message.id)?.(message);
    waiting.delete(message.id);
  }
});

const send = (method, params = {}) =>
  new Promise((resolve) => {
    const id = nextId++;
    waiting.set(id, resolve);
    toChrome.write(`${JSON.stringify({ id, method, params })}\0`);
  });

chrome.on('exit', () => process.exit(0));

const answer = await send('Extensions.loadUnpacked', { path: EXTENSION });
if (answer.error) {
  console.error(`Chrome did not load the extension: ${answer.error.message}`);
} else {
  console.log(`Dunkey is loaded (id ${answer.result.id}). Close the Chrome window to stop.`);
}
