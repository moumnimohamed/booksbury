// Checks the curated book titles of the French and Arabic shelves
// (src/constants/genres/) against YouTube, with the same search and filter as
// the app: long videos only, summaries and reviews skipped. Prints what each
// title finds, so a title that finds nothing, or the wrong thing, can be fixed.
//
//   node scripts/check-catalogue.mjs          (French and Arabic)
//   node scripts/check-catalogue.mjs fr       (one language)
import { Innertube, YTNodes } from 'youtubei.js';

import { genresFor } from '../src/constants/categories.ts';
import { isFullRecording } from '../src/utils/audiobookTitle.ts';

const PAUSE_MS = 500;
const languages = process.argv[2] ? [process.argv[2]] : ['fr', 'ar'];
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const youtube = await Innertube.create({ retrieve_player: false });
let missing = 0;
let checked = 0;

for (const language of languages) {
  console.log(`\n# ${language}`);
  for (const genre of genresFor(language)) {
    console.log(`\n## ${genre.key}`);
    for (const title of genre.famousTitles ?? []) {
      checked++;
      try {
        const results = await youtube.search(title, { type: 'video', duration: 'over_twenty_mins' });
        const book = results.videos.filterType(YTNodes.Video).find((video) => isFullRecording(video.title.toString()));
        if (book) {
          console.log(`ok       ${title}\n         -> ${book.title.toString().slice(0, 90)} [${book.duration?.text ?? '?'}] (${book.author?.name ?? '?'})`);
        } else {
          missing++;
          console.log(`MISSING  ${title}`);
        }
      } catch (error) {
        missing++;
        console.log(`ERROR    ${title}: ${error instanceof Error ? error.message.slice(0, 80) : error}`);
      }
      await wait(PAUSE_MS);
    }
  }
}

console.log(`\n${checked - missing} of ${checked} titles found a full recording.`);
process.exitCode = missing > 0 ? 1 : 0;
