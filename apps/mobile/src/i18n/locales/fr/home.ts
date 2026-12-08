import type { home as source } from '../en/home';
import type { LocaleOf } from '../shape';

export const home: LocaleOf<typeof source> = {
  greeting: 'Salam, qu’est-ce que tu écoutes aujourd’hui ?',
  greetingNamed: 'Salam {{name}}, qu’est-ce que tu écoutes aujourd’hui ?',
  addBook: 'Ajouter un livre',
  dunkeyChill: 'Détends-toi. Écoute, c’est tout.',
  dunkeyChillNamed: 'Détends-toi, {{name}}. Écoute, c’est tout.',
  dunkeyHappy: 'Yalla ! Des cartes t’attendent.',
  dunkeyHappyNamed: 'Yalla {{name}} ! Des cartes t’attendent.',
  dunkeySleepy: 'Pas encore de cartes aujourd’hui. Juste une ?',
  dunkeySleepyNamed: 'Pas encore de cartes aujourd’hui, {{name}}. Juste une ?',
  dunkeySad: 'Tu m’as manqué hier.',
  dunkeySadNamed: 'Tu m’as manqué hier, {{name}}.',
  dunkeyGrumpy: 'Hmph. Tu étais où ?',
  dunkeyGrumpyNamed: 'Hmph, {{name}}. Tu étais où ?',
  cardsWaiting_one: '{{count}} carte t’attend',
  cardsWaiting_other: '{{count}} cartes t’attendent',
  reviewEstimate: '{{minutes}} min · +{{xp}} XP',
  startReview_one: 'Commencer la révision, {{count}} carte',
  startReview_other: 'Commencer la révision, {{count}} cartes',
  allGenres: 'Tout',
  continueListening: 'Reprendre l’écoute',
  seeAllShelf: 'Tout voir : {{title}}',
  nothingFound: 'Rien trouvé.',
  finished: 'Terminé',
  timeLeft: 'Reste {{time}}',
};
