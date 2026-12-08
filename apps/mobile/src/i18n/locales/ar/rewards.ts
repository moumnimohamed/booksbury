import type { rewards as source } from '../en/rewards';
import type { LocaleOf } from '../shape';

// "‎" (left-to-right mark) keeps "+10 XP" and "30 / 100 XP" in their Latin order inside a right-to-left line.
export const rewards: LocaleOf<typeof source> = {
  levelFoal: 'جحش',
  levelTrotter: 'مهرول',
  levelScholar: 'حمار مثقف',
  levelCaravanLeader: 'قائد القافلة',
  level: 'المستوى {{level}}',
  levelTag: 'المستوى',
  levelWithTitle: 'المستوى {{level}}، {{title}}',
  nextLevel: 'التالي: المستوى {{level}}',
  streak_zero: 'لا سلسلة أيام بعد',
  streak_one: 'سلسلة من يوم واحد',
  streak_two: 'سلسلة من يومين',
  streak_few: 'سلسلة من {{count}} أيام',
  streak_many: 'سلسلة من {{count}} يومًا',
  streak_other: 'سلسلة من {{count}} يوم',
  noStreak: 'لا توجد سلسلة أيام حاليًا',
  xpProgress: '‎{{earned}} / {{needed}} XP',
  xpToNextLevel: '{{earned}} من {{needed}} XP للوصول إلى المستوى التالي',
  xpGained: '‎+{{amount}} XP',
  levelUpTitle: 'المستوى {{level}}: {{title}}',
  levelUpCheer: 'مزيان!',
  levelUpCheerNamed: 'مزيان يا {{name}}!',
  chapterFinished: 'انتهى الفصل',
};
