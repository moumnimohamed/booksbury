import type { home as source } from '../en/home';
import type { LocaleOf } from '../shape';

export const home: LocaleOf<typeof source> = {
  greeting: 'سلام، إلى ماذا ستستمع اليوم؟',
  greetingNamed: 'سلام {{name}}، إلى ماذا ستستمع اليوم؟',
  addBook: 'إضافة كتاب',
  dunkeyChill: 'استرخ. استمع فقط.',
  dunkeyChillNamed: 'استرخ يا {{name}}. استمع فقط.',
  dunkeyHappy: 'يلا! البطاقات بانتظارك.',
  dunkeyHappyNamed: 'يلا يا {{name}}! البطاقات بانتظارك.',
  dunkeySleepy: 'اشتقت إليك أمس.',
  dunkeySleepyNamed: 'اشتقت إليك أمس يا {{name}}.',
  cardsWaiting_zero: 'لا بطاقات بانتظارك',
  cardsWaiting_one: 'بطاقة واحدة بانتظارك',
  cardsWaiting_two: 'بطاقتان بانتظارك',
  cardsWaiting_few: '{{count}} بطاقات بانتظارك',
  cardsWaiting_many: '{{count}} بطاقة بانتظارك',
  cardsWaiting_other: '{{count}} بطاقة بانتظارك',
  // "‎" (left-to-right mark) keeps "+50 XP" in its Latin order inside the right-to-left line.
  reviewEstimate: '{{minutes}} د · ‎+{{xp}} XP',
  startReview_zero: 'ابدأ المراجعة',
  startReview_one: 'ابدأ المراجعة، بطاقة واحدة',
  startReview_two: 'ابدأ المراجعة، بطاقتان',
  startReview_few: 'ابدأ المراجعة، {{count}} بطاقات',
  startReview_many: 'ابدأ المراجعة، {{count}} بطاقة',
  startReview_other: 'ابدأ المراجعة، {{count}} بطاقة',
  allGenres: 'الكل',
  continueListening: 'تابع الاستماع',
  seeAllShelf: 'عرض الكل: {{title}}',
  nothingFound: 'لم نجد شيئًا.',
  finished: 'مكتمل',
  timeLeft: 'بقي {{time}}',
};
