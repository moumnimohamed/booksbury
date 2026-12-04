// Bundles the extension into dist/. Manifest V3 forbids remotely hosted code, so
// everything is bundled.
//
//   npm run build   one production build
//   npm run watch   rebuilds on every change (reload the extension in chrome://extensions)
//
// The Appwrite and Google settings come from the env vars below, or from
// apps/extension/.env.local (KEY=VALUE lines, ignored by git). An env var wins
// over the file. A missing one only warns: the popup then says the build is not set up.
import { context, build } from 'esbuild';
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const isWatch = process.argv.includes('--watch');
/** For the Chrome Web Store (scripts/package.mjs): it refuses a new item whose manifest has a "key". */
const isStoreBuild = process.argv.includes('--store');
const require = createRequire(import.meta.url);

const PLACEHOLDER_PREFIX = 'REPLACE_WITH_';
const FONT_WEIGHTS = [500, 700, 800];
const CONFIG_NAMES = ['APPWRITE_ENDPOINT', 'APPWRITE_PROJECT_ID', 'GOOGLE_WEB_CLIENT_ID'];
const APPWRITE_CLOUD_HOST_PATTERN = 'https://*.cloud.appwrite.io/*';

/** Simple KEY=VALUE parse: blank lines and # comments skipped, optional quotes removed. */
const readEnvFile = (path) => {
  if (!existsSync(path)) return {};
  const values = {};
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (!match || line.trimStart().startsWith('#')) continue;
    const [, key, rawValue] = match;
    values[key] = rawValue.replace(/^(['"])(.*)\1$/, '$2');
  }
  return values;
};

const readConfig = () => {
  const fileValues = readEnvFile(join(ROOT, '.env.local'));
  const config = {};
  for (const name of CONFIG_NAMES) {
    const value = (process.env[name] || fileValues[name] || '').trim();
    config[name] = value && !value.startsWith(PLACEHOLDER_PREFIX) ? value : undefined;
    if (config[name]) continue;
    if (name === 'GOOGLE_WEB_CLIENT_ID') console.log(`- ${name} is not set: the popup offers email and password only.`);
    else console.warn(`! ${name} is not set: nobody can log in with this build. See README.`);
  }
  return config;
};

const config = readConfig();

const shared = {
  bundle: true,
  // config.ts reads these globals. `undefined` keeps its REPLACE_WITH_ placeholder.
  define: Object.fromEntries(CONFIG_NAMES.map((name) => [`__${name}__`, config[name] === undefined ? 'undefined' : JSON.stringify(config[name])])),
  target: 'chrome116',
  platform: 'browser',
  legalComments: 'none',
  minify: !isWatch,
  sourcemap: isWatch ? 'inline' : false,
  logLevel: 'info',
};

const configs = [
  // The service worker is declared with "type": "module" in the manifest.
  { ...shared, entryPoints: [join(ROOT, 'src/background.ts')], outfile: join(DIST, 'background.js'), format: 'esm' },
  { ...shared, entryPoints: [join(ROOT, 'src/content.ts')], outfile: join(DIST, 'content.js'), format: 'iife' },
  { ...shared, entryPoints: [join(ROOT, 'src/popup.ts')], outfile: join(DIST, 'popup.js'), format: 'iife' },
];

/**
 * The manifest allows Appwrite Cloud (*.cloud.appwrite.io). A self-hosted endpoint
 * gets its own origin added, or the service worker could not call it.
 */
const addEndpointHostPermission = (manifest) => {
  if (!config.APPWRITE_ENDPOINT) return;
  let endpoint;
  try {
    endpoint = new URL(config.APPWRITE_ENDPOINT);
  } catch {
    console.warn(`! APPWRITE_ENDPOINT "${config.APPWRITE_ENDPOINT}" is not a URL.`);
    return;
  }
  if (endpoint.protocol !== 'https:') console.warn('! APPWRITE_ENDPOINT is not https: Appwrite sessions need a secure origin.');
  const isCloud = endpoint.protocol === 'https:' && endpoint.hostname.endsWith('.cloud.appwrite.io');
  const permissions = manifest.host_permissions ?? [];
  if (isCloud && permissions.includes(APPWRITE_CLOUD_HOST_PATTERN)) return;
  const pattern = `${endpoint.origin}/*`;
  if (!permissions.includes(pattern)) manifest.host_permissions = [...permissions, pattern];
  console.log(`Added ${pattern} to host_permissions for the self-hosted Appwrite endpoint.`);
};

/**
 * Copies static/ and the Nunito fonts. A manifest `key` that is still the
 * placeholder is left out: Chrome refuses to load a manifest with an invalid key.
 */
const copyStatic = () => {
  cpSync(join(ROOT, 'static'), DIST, { recursive: true });

  const manifest = JSON.parse(readFileSync(join(ROOT, 'static/manifest.json'), 'utf8'));
  if (typeof manifest.key === 'string' && manifest.key.startsWith(PLACEHOLDER_PREFIX)) {
    delete manifest.key;
    console.warn('! manifest "key" is still a placeholder: left out of dist/, so the extension id depends on the folder path. See README.');
  }
  if (isStoreBuild && manifest.key) {
    delete manifest.key;
    console.log('- manifest "key" left out for the Chrome Web Store.');
  }
  // "identity" only serves Google sign-in. Without a Google client it is unused, and the
  // Chrome Web Store rejects a version that asks for a permission it does not need.
  if (!config.GOOGLE_WEB_CLIENT_ID) {
    manifest.permissions = (manifest.permissions ?? []).filter((permission) => permission !== 'identity');
    console.log('- "identity" permission left out: no Google sign-in in this build.');
  }
  addEndpointHostPermission(manifest);
  writeFileSync(join(DIST, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);

  mkdirSync(join(DIST, 'fonts'), { recursive: true });
  const fontDir = join(dirname(require.resolve('@fontsource/nunito/package.json')), 'files');
  for (const weight of FONT_WEIGHTS) {
    copyFileSync(join(fontDir, `nunito-latin-${weight}-normal.woff2`), join(DIST, 'fonts', `nunito-${weight}.woff2`));
  }
};

rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });
copyStatic();

if (isWatch) {
  const contexts = await Promise.all(configs.map((config) => context(config)));
  await Promise.all(contexts.map((ctx) => ctx.watch()));
  console.log('Watching src/ (static/ is copied once; restart watch after changing it).');
} else {
  await Promise.all(configs.map((config) => build(config)));
}
