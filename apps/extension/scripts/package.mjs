// Builds the extension for the Chrome Web Store and zips dist/ into release/.
//
//   npm run package                  release/dunkey-extension-<version>.zip, for updates
//   npm run package -- --first-upload  also puts key.pem in the zip, for the very first
//                                    upload only, so the store keeps the extension id
//                                    that Appwrite and Google already know
//
// The store refuses a new item whose manifest has a "key" field, so this build
// leaves it out (scripts/build.mjs --store). The zip is written here with zlib,
// because some Windows zip tools write backslash paths the store cannot read.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateRawSync } from 'node:zlib';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const RELEASE = join(ROOT, 'release');
const KEY_PATH = join(ROOT, 'key.pem');
const isFirstUpload = process.argv.includes('--first-upload');

execFileSync(process.execPath, [join(ROOT, 'scripts', 'build.mjs'), '--store'], { stdio: 'inherit' });

const listFiles = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });

const entries = listFiles(DIST).map((path) => ({ name: relative(DIST, path).split('\\').join('/'), data: readFileSync(path) }));
if (isFirstUpload) {
  if (!existsSync(KEY_PATH)) throw new Error('key.pem is missing: run `npm run key` first, or package without --first-upload.');
  entries.push({ name: 'key.pem', data: readFileSync(KEY_PATH) });
}

/** A minimal zip (deflate, UTF-8 names, forward slashes), enough for the Chrome Web Store. */
const writeZip = (files) => {
  const now = new Date();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2);
  const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const UTF8_FLAG = 0x0800;
  const DEFLATE = 8;
  const chunks = [];
  const central = [];
  let offset = 0;

  for (const file of files) {
    const name = Buffer.from(file.name, 'utf8');
    const compressed = deflateRawSync(file.data, { level: 9 });
    const crc = crc32(file.data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(UTF8_FLAG, 6);
    local.writeUInt16LE(DEFLATE, 8);
    local.writeUInt16LE(dosTime, 10);
    local.writeUInt16LE(dosDate, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(file.data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    chunks.push(local, name, compressed);

    const header = Buffer.alloc(46);
    header.writeUInt32LE(0x02014b50, 0);
    header.writeUInt16LE(20, 4);
    header.writeUInt16LE(20, 6);
    header.writeUInt16LE(UTF8_FLAG, 8);
    header.writeUInt16LE(DEFLATE, 10);
    header.writeUInt16LE(dosTime, 12);
    header.writeUInt16LE(dosDate, 14);
    header.writeUInt32LE(crc, 16);
    header.writeUInt32LE(compressed.length, 20);
    header.writeUInt32LE(file.data.length, 24);
    header.writeUInt16LE(name.length, 28);
    header.writeUInt32LE(offset, 42);
    central.push(header, name);

    offset += local.length + name.length + compressed.length;
  }

  const centralSize = central.reduce((size, chunk) => size + chunk.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...chunks, ...central, end]);
};

const { version } = JSON.parse(readFileSync(join(DIST, 'manifest.json'), 'utf8'));
mkdirSync(RELEASE, { recursive: true });
const zipPath = join(RELEASE, `dunkey-extension-${version}${isFirstUpload ? '-first-upload' : ''}.zip`);
const zip = writeZip(entries);
writeFileSync(zipPath, zip);
console.log(`\n${zipPath} (${entries.length} files, ${Math.round(zip.length / 1024)} KB)`);
if (isFirstUpload) console.log('This zip holds key.pem, the private key of the extension id: upload it to the Chrome Web Store only, never share it.');
