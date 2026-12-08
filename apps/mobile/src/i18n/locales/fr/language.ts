import type { language as source } from '../en/language';
import type { LocaleOf } from '../shape';

export const language: LocaleOf<typeof source> = {
  title: 'Quelle langue veux-tu apprendre ?',
  subtitle: 'L’application et tous les livres seront dans cette langue. Tu pourras la changer plus tard dans Profil.',
  setting: 'Langue',
  restartTitle: 'Redémarrer Dunkey ?',
  restartMessage: 'Dunkey redémarre une fois pour changer le sens de lecture. Rien ne sera perdu.',
  restartConfirm: 'Redémarrer',
  restartManual: 'Ferme puis rouvre Dunkey pour terminer le changement de langue.',
};
