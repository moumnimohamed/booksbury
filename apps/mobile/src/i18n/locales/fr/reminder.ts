import type { reminder as source } from '../en/reminder';
import type { LocaleOf } from '../shape';

export const reminder: LocaleOf<typeof source> = {
  title: 'Rappel hebdomadaire',
  firstTimeTitle: 'Un petit rappel chaque semaine ?',
  body: 'Une fois par semaine, Dunkey te dit combien de mots attendent une révision. Rien à réviser, pas de message.',
  remindMe: 'Me le rappeler',
  day: 'Jour',
  time: 'Heure',
  timeLabel: 'Heure du rappel',
  timeChange: 'Heure du rappel, {{time}}. Modifier',
  notNow: 'Pas maintenant',
  notificationsOffTitle: 'Les notifications sont désactivées',
  notificationsOffBody: 'Autorise Dunkey à envoyer des notifications dans les réglages du téléphone, puis réessaie.',
  setTitle: 'Rappel programmé',
  setBody: 'Chaque {{day}} à {{time}}, quand des mots t’attendent.',

  channelName: 'Rappels de révision',
  notificationTitle: 'Révision de la semaine',
  notificationBody_one: 'Tu as {{count}} mot à réviser. Yalla !',
  notificationBody_other: 'Tu as {{count}} mots à réviser. Yalla !',
  notificationBodyNamed_one: 'Yalla {{name}}, tu as {{count}} mot à réviser.',
  notificationBodyNamed_other: 'Yalla {{name}}, tu as {{count}} mots à réviser.',
};
