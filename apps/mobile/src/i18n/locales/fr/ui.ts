import type { ui as source } from '../en/ui';
import type { LocaleOf } from '../shape';

export const ui: LocaleOf<typeof source> = {
  closeMenu: 'Fermer le menu',
  deleteItem: 'Supprimer {{label}}',
  somethingWentWrong: 'Une erreur s’est produite.',
  percent: '{{value}} %',
  morning: 'matin',
  afternoon: 'après-midi',
  evening: 'soir',
  spokenHours_one: '{{count}} heure',
  spokenHours_other: '{{count}} heures',
  spokenMinutes_one: '{{count}} minute',
  spokenMinutes_other: '{{count}} minutes',
  spokenSeconds_one: '{{count}} seconde',
  spokenSeconds_other: '{{count}} secondes',
};
