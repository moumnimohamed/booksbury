import { common } from './en/common.ts';
import { language } from './en/language.ts';
import { onboarding } from './en/onboarding.ts';
import { home } from './en/home.ts';
import { extension } from './en/extension.ts';
import { mascot } from './en/mascot.ts';
import { rewards } from './en/rewards.ts';
import { tabs } from './en/tabs.ts';
import { study } from './en/study.ts';
import { flashcards } from './en/flashcards.ts';
import { stats } from './en/stats.ts';
import { reminder } from './en/reminder.ts';
import { profile } from './en/profile.ts';
import { account } from './en/account.ts';
import { auth } from './en/auth.ts';
import { ai } from './en/ai.ts';
import { library } from './en/library.ts';
import { search } from './en/search.ts';
import { importBook } from './en/importBook.ts';
import { book } from './en/book.ts';
import { ui } from './en/ui.ts';
import { player } from './en/player.ts';
import { errors } from './en/errors.ts';
import { genres } from './en/genres.ts';
import { readAloud } from './en/readAloud.ts';

/**
 * English texts, one file per area in en/. English is the source: fr/ and ar/
 * follow its keys (tests/locales.test.mjs checks it). Plain data, so tests can load it.
 */
export const en = {
  common,
  language,
  onboarding,
  home,
  extension,
  mascot,
  rewards,
  tabs,
  study,
  flashcards,
  stats,
  reminder,
  profile,
  account,
  auth,
  ai,
  library,
  search,
  importBook,
  book,
  ui,
  player,
  errors,
  genres,
  readAloud,
};
