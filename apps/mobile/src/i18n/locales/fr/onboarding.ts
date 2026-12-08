import type { onboarding as source } from '../en/onboarding';
import type { LocaleOf } from '../shape';

export const onboarding: LocaleOf<typeof source> = {
  welcomeTitle: 'Salam, moi c’est Dunkey',
  welcomeTitleNamed: 'Salam {{name}}, moi c’est Dunkey',
  welcomeSubtitle: 'Apprendre, pour les paresseux. Écoute des livres, attrape des mots et laisse-moi faire le reste.',

  memoryTitle: 'L’effet de supériorité de l’image',
  memorySubtitle: 'Ton cerveau retient bien mieux les images que les mots seuls. Chaque carte Dunkey associe un mot à une image.',
  memorySampleWord: 'Pomme',
  memoryWordAlone: 'Un mot seul',
  memoryRemembered: 'Mémorisé',

  chromeTitle: 'Comment ça marche dans Chrome',
  chromeSampleSentence: 'Le chat dort au soleil.',
  chromeSceneLabel: 'Dans Chrome, la phrase « {{sentence}} » est attrapée et arrive sur ton téléphone sous forme de flashcard avec une image',
  chromeYourCards: 'Tes cartes',

  progressTitle: 'Regarde-toi progresser',
  progressSubtitle: 'Chaque carte glissée compte. Vois les mots gagnés chaque semaine, chaque mois et chaque année.',
  dayMon: 'lun.',
  dayTue: 'mar.',
  dayWed: 'mer.',
  dayThu: 'jeu.',
  dayFri: 'ven.',
  daySat: 'sam.',
  daySun: 'dim.',

  accountTitle: 'Garde tes cartes en sécurité',
  accountSubtitle: 'Un compte garde tes flashcards sur tous tes téléphones et dans Chrome. Il t’en faut un pour écouter et pour créer des cartes.',
  accountButton: 'Créer un compte ou se connecter',
  accountSheetReason: 'Crée un compte ou connecte-toi pour garder tes flashcards.',
  accountLater: 'Ou continue et fais-le plus tard.',
  accountSignedIn: 'Ton compte est connecté',
  accountSignedInAs: 'Compte connecté : {{name}}',

  genresTitle: 'Choisis tes genres',
  genresSubtitle: 'Tes étagères de l’Accueil les suivent. Tu pourras les changer plus tard dans Profil.',

  picturesTitle: 'Qui peint tes images ?',
  picturesSubtitle:
    'Les IA gratuites marchent tout de suite, mais elles sont lentes. Connecte ta propre IA pour des images rapides, payées à l’image sur ton compte.',
  picturesSampleWord: 'Phare',
  picturesSampleLabel: 'Un phare sur une dune au bord de la mer, peint par une IA',
  picturesPaintedBy: 'Peint par {{ai}}',

  pageOf_one: 'Page {{page}} sur {{count}}',
  pageOf_other: 'Page {{page}} sur {{count}}',
  nextPage: 'Page suivante',
  getStarted: 'C’est parti',

  editGenresTitle: 'Choisis tes genres préférés',
  editGenresSubtitle: 'Tes étagères de l’Accueil les suivent.',
  editGenresEmpty: 'Yalla ! Choisis tes genres.',
  editGenresEmptyNamed: 'Yalla, {{name}} ! Choisis tes genres.',
  editGenresPicked: 'Mzyan ! Tu as bon goût.',
  editGenresPickedNamed: 'Mzyan, {{name}} ! Tu as bon goût.',
};
