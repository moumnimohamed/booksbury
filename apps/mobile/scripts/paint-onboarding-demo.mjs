// Paints the demo pictures of the onboarding once, with the app's own card
// prompt (src/utils/coverPrompt.ts) through the free FLUX.1 schnell demo, and
// saves them in assets/onboarding/. Run again only to repaint them:
//
//   node scripts/paint-onboarding-demo.mjs           (paints the missing ones)
//   node scripts/paint-onboarding-demo.mjs --force   (paints all of them again)
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildPassagePrompt, NEGATIVE_PROMPT } from '../src/utils/coverPrompt.ts';

const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'onboarding');
const FLUX = 'https://black-forest-labs-flux-1-schnell.hf.space/gradio_api/call/infer';
const SIZE = 768;
const STEPS = 4;

/** The cards shown in the onboarding: a word, and the seed that gave a good picture. */
const DEMOS = [
  { name: 'apple', text: 'apple', seed: 4242 },
  { name: 'lighthouse', text: 'lighthouse', seed: 7311 },
  { name: 'cat', text: 'The cat sleeps in the sun.', seed: 5150 },
];

const paintWithFlux = async (prompt, seed) => {
  const submit = await fetch(FLUX, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: [prompt, seed, false, SIZE, SIZE, STEPS] }),
  });
  const { event_id: eventId } = await submit.json();
  if (!eventId) throw new Error(`FLUX refused (${submit.status})`);
  const events = await (await fetch(`${FLUX}/${eventId}`)).text();
  const completed = /event: complete\s*\ndata: (.*)/.exec(events)?.[1];
  if (!completed) throw new Error(`FLUX gave no picture: ${events.slice(0, 200)}`);
  const url = JSON.parse(completed)[0]?.url;
  if (!url) throw new Error('FLUX answered without a file');
  const image = await fetch(url);
  return { bytes: Buffer.from(await image.arrayBuffer()), extension: extname(new URL(url).pathname) || '.webp', painter: 'FLUX.1 schnell' };
};

const HORDE = 'https://aihorde.net/api/v2';
const HORDE_HEADERS = { apikey: '0000000000', 'Client-Agent': 'dunkey:1.0:anonymous', 'Content-Type': 'application/json' };
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** AI Horde, free and without a daily limit, when the FLUX demo is out of allowance. Slower: a queue of volunteers. */
const paintWithHorde = async (prompt, seed) => {
  const submit = await fetch(`${HORDE}/generate/async`, {
    method: 'POST',
    headers: HORDE_HEADERS,
    body: JSON.stringify({
      prompt: `${prompt} ### ${NEGATIVE_PROMPT}`,
      params: { width: 576, height: 576, steps: 20, n: 1, seed: String(seed) },
      nsfw: false,
      censor_nsfw: true,
    }),
  });
  const job = await submit.json();
  if (!job.id) throw new Error(`AI Horde refused: ${JSON.stringify(job).slice(0, 200)}`);
  for (let attempt = 0; attempt < 120; attempt++) {
    await wait(5000);
    const check = await (await fetch(`${HORDE}/generate/check/${job.id}`, { headers: HORDE_HEADERS })).json();
    if (check.done) break;
    if (attempt % 6 === 0) console.log(`  AI Horde: about ${check.wait_time ?? '?'} s left`);
  }
  const status = await (await fetch(`${HORDE}/generate/status/${job.id}`, { headers: HORDE_HEADERS })).json();
  const url = status.generations?.[0]?.img;
  if (!url) throw new Error('AI Horde gave no picture');
  const image = await fetch(url);
  return { bytes: Buffer.from(await image.arrayBuffer()), extension: '.webp', painter: 'AI Horde' };
};

const paint = async (prompt, seed) => {
  try {
    return await paintWithFlux(prompt, seed);
  } catch (error) {
    console.log(`  FLUX.1 schnell failed (${error.message.slice(0, 80)}), trying AI Horde`);
    return paintWithHorde(prompt, seed);
  }
};

mkdirSync(OUT_DIR, { recursive: true });
const isForced = process.argv.includes('--force');
const existing = existsSync(OUT_DIR) ? readdirSync(OUT_DIR) : [];
for (const demo of DEMOS) {
  if (!isForced && existing.some((file) => file.startsWith(`${demo.name}.`))) {
    console.log(`kept ${demo.name}`);
    continue;
  }
  const { bytes, extension, painter } = await paint(buildPassagePrompt(demo.text), demo.seed);
  const path = join(OUT_DIR, `${demo.name}${extension}`);
  writeFileSync(path, bytes);
  console.log(`painted ${demo.name} by ${painter} -> ${path} (${Math.round(bytes.length / 1024)} KB)`);
}
