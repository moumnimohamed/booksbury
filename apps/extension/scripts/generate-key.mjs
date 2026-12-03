// Gives the extension a fixed id, so the Google redirect URI
// (https://<id>.chromiumapp.org/) and the Appwrite Web platform, both tied to one
// extension id, keep working on every machine that loads it.
//
//   npm run key             creates key.pem (once), writes its public key into
//                           static/manifest.json and prints the extension id
//   npm run key -- --dry-run  prints a throwaway id and key, writes nothing
//
// key.pem is the private half. Keep it out of git (the repo ignores *.pem) and keep
// a copy somewhere safe: it is what proves the id is yours if you ever pack the
// extension yourself. The Chrome Web Store uses its own key and ignores this one.
import { createHash, createPublicKey, generateKeyPairSync } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const KEY_PATH = join(ROOT, 'key.pem');
const MANIFEST_PATH = join(ROOT, 'static', 'manifest.json');
const isDryRun = process.argv.includes('--dry-run');

const readOrCreatePrivateKey = () => {
  if (!isDryRun && existsSync(KEY_PATH)) return readFileSync(KEY_PATH, 'utf8');
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
  if (!isDryRun) writeFileSync(KEY_PATH, privateKey, { mode: 0o600 });
  return privateKey;
};

/** Chrome's id: the first 128 bits of the SHA-256 of the public key, written with the letters a to p. */
const extensionIdOf = (publicKeyDer) =>
  [...createHash('sha256').update(publicKeyDer).digest('hex').slice(0, 32)].map((digit) => String.fromCharCode(97 + parseInt(digit, 16))).join('');

const privateKey = readOrCreatePrivateKey();
const publicKeyDer = createPublicKey(privateKey).export({ type: 'spki', format: 'der' });
const publicKey = publicKeyDer.toString('base64');
const extensionId = extensionIdOf(publicKeyDer);

if (!isDryRun) {
  const manifest = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
  manifest.key = publicKey;
  writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Private key: ${KEY_PATH} (keep it, never commit it)`);
  console.log(`Wrote the public key into ${MANIFEST_PATH}`);
}
console.log(`Public key ("key" in the manifest):\n${publicKey}`);
console.log(`Extension id: ${extensionId}`);
console.log(`Google redirect URI: https://${extensionId}.chromiumapp.org/`);
