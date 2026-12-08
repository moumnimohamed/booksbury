import type { rewards as source } from '../en/rewards';
import type { LocaleOf } from '../shape';

export const rewards: LocaleOf<typeof source> = {
  levelFoal: 'Ânon',
  levelTrotter: 'Trotteur',
  levelScholar: 'Âne savant',
  levelCaravanLeader: 'Chef de caravane',
  level: 'Niveau {{level}}',
  levelTag: 'NIVEAU',
  levelWithTitle: 'Niveau {{level}}, {{title}}',
  nextLevel: 'Prochain : niveau {{level}}',
  streak_one: '{{count}} jour d’affilée',
  streak_other: '{{count}} jours d’affilée',
  noStreak: 'Pas de série pour le moment',
  xpProgress: '{{earned}} / {{needed}} XP',
  xpToNextLevel: '{{earned}} XP sur {{needed}} avant le niveau suivant',
  xpGained: '+{{amount}} XP',
  levelUpTitle: 'Niveau {{level}} : {{title}}',
  levelUpCheer: 'Mzyan !',
  levelUpCheerNamed: 'Mzyan, {{name}} !',
  chapterFinished: 'Chapitre terminé',
};
