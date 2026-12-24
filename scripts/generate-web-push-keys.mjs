import { generateKeyPairSync } from 'node:crypto';
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const mobileEnv = join(root, 'apps/mobile/.env.local');
const webEnv = join(root, 'apps/web/.env.local');
const read = (file) => existsSync(file) ? readFileSync(file, 'utf8') : '';
const value = (content, key) => content.match(new RegExp(`^${key}=(.*)$`, 'm'))?.[1]?.trim();
const set = (content, key, next) => {
  const line = `${key}=${next}`;
  return new RegExp(`^${key}=.*$`, 'm').test(content)
    ? content.replace(new RegExp(`^${key}=.*$`, 'm'), line)
    : `${content.trimEnd()}\n${line}\n`;
};

const write = process.argv.includes('--write');
const existingMobile = write ? read(mobileEnv) : '';
const existingWeb = write ? read(webEnv) : '';
if (write && (value(existingMobile, 'WEB_PUSH_PRIVATE_KEY') || value(existingMobile, 'WEB_PUSH_PUBLIC_KEY')
  || value(existingWeb, 'NEXT_PUBLIC_WEB_PUSH_PUBLIC_KEY'))) {
  throw new Error('Push keys already exist. Reusing them preserves existing subscriptions.');
}

const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const jwk = privateKey.export({ format: 'jwk' });
const publicKey = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')]).toString('base64url');
if (write) {
  const contact = process.env.WEB_PUSH_CONTACT || 'mailto:you@example.com';
  let mobile = set(existingMobile, 'WEB_PUSH_PUBLIC_KEY', publicKey);
  mobile = set(mobile, 'WEB_PUSH_PRIVATE_KEY', jwk.d);
  mobile = set(mobile, 'WEB_PUSH_CONTACT', contact);
  writeFileSync(mobileEnv, mobile, { mode: 0o600 });
  writeFileSync(webEnv, set(existingWeb, 'NEXT_PUBLIC_WEB_PUSH_PUBLIC_KEY', publicKey), { mode: 0o600 });
  chmodSync(mobileEnv, 0o600);
  chmodSync(webEnv, 0o600);
  console.log('Push keys saved in ignored mobile and web .env.local files.');
} else {
  console.log(`NEXT_PUBLIC_WEB_PUSH_PUBLIC_KEY=${publicKey}`);
  console.log(`WEB_PUSH_PUBLIC_KEY=${publicKey}`);
  console.log(`WEB_PUSH_PRIVATE_KEY=${jwk.d}`);
  console.log('WEB_PUSH_CONTACT=mailto:you@example.com');
}
