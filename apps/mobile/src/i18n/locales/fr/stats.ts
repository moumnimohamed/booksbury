import type { stats as source } from '../en/stats';
import type { LocaleOf } from '../shape';

export const stats: LocaleOf<typeof source> = {
  title: 'Progression',
  periodWeek: 'Semaine',
  periodMonth: 'Mois',
  periodYear: 'Année',
  countKnown_one: 'connu',
  countKnown_other: 'connus',
  countLearning: 'en cours',
  countToReview: 'à réviser',
  countCards_one: 'carte',
  countCards_other: 'cartes',
  loadError: 'Impossible de lire les statistiques.',
  empty: 'Fais glisser quelques cartes et ta progression apparaîtra ici.',
  studyNow: 'Étudier maintenant',
  gainedEmpty: 'Retiens un mot trois sessions de suite et il rejoint cette liste.',

  newWordsKnown: 'Nouveaux mots connus',
  newWordsKnownTotal: 'Nouveaux mots connus ({{total}})',
  stillToRemember: 'Encore à retenir',
  stillToRememberTotal: 'Encore à retenir ({{total}})',
  noChangeWeek: 'Aucun changement cette semaine',
  noChangeMonth: 'Aucun changement en 5 semaines',
  noChangeYear: 'Aucun changement cette année',
  changeWeek: '{{change}} cette semaine',
  changeMonth: '{{change}} en 5 semaines',
  changeYear: '{{change}} cette année',

  thisWeek: 'Cette semaine',
  seeMore: 'Voir plus',
  weekEmpty: 'Étudie quelques cartes et ta semaine apparaîtra ici.',
};
