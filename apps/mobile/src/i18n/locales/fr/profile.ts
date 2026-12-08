import type { profile as source } from '../en/profile';
import type { LocaleOf } from '../shape';

export const profile: LocaleOf<typeof source> = {
  title: 'Profil',

  dunkeySleepy: 'Tu m’as manqué hier.',
  dunkeyHappy: 'Mzyan ! Bien joué aujourd’hui.',
  dunkeyHappyNamed: 'Mzyan, {{name}} ! Bien joué aujourd’hui.',
  dunkeyChill: 'Relax. Écoute, c’est tout.',

  yourName: 'Ton prénom',
  yourNameIs: 'Ton prénom, {{name}}',
  addYourName: 'Ajouter ton prénom',
  nameHint: 'Ouvre un champ pour le modifier',
  firstName: 'Prénom',
  levelLine: 'Niveau {{level}} · {{title}}',

  groupAccount: 'Compte',
  yourAccount: 'Ton compte',
  signOut: 'Se déconnecter',
  signOutConfirmTitle: 'Se déconnecter ?',
  signOutConfirmMessage: 'Tes flashcards restent dans ton compte et reviennent quand tu te reconnectes. Elles sont retirées de ce téléphone.',
  signOutFailed: 'Déconnexion impossible',
  logInOrCreate: 'Se connecter ou créer un compte',
  savesYourCards: 'Enregistre tes cartes',

  groupAppearance: 'Apparence',
  theme: 'Thème',
  themeLight: 'Clair',
  themeDark: 'Sombre',
  themeAuto: 'Auto',
  kidsMode: 'Mode enfants',
  kidsModeDetail: 'Boutons plus grands, plus de Dunkey, images sûres',

  groupListening: 'Écoute',
  speed: 'Vitesse',
  speedValue: '{{rate}}x',
  skipBack: 'Saut en arrière',
  skipForward: 'Saut en avant',
  secondsShort: '{{seconds}} s',
  seconds_one: '{{count}} seconde',
  seconds_other: '{{count}} secondes',

  groupBooks: 'Livres et cartes',
  favouriteGenres: 'Genres préférés',
  translateTo: 'Traduire les cartes en',
  whisperModel: 'Modèle de transcription',
  whisperFast: 'Rapide',
  whisperAccurate: 'Précis',
  downloadSize: 'Téléchargement de {{size}} Mo',

  groupLearning: 'Apprentissage',
  progress: 'Progression',
  wordsGained: 'Mots acquis',
  weeklyReminder: 'Rappel hebdomadaire',
  reminderOff: 'Désactivé',

  groupPictures: 'Images',
  aiOrder: 'Ordre des IA',
  aiFirst: '{{name}} en premier',
  connectAi: 'Connecter une IA',
  aiConnected_one: '{{count}} connectée',
  aiConnected_other: '{{count}} connectées',
  noAi: 'Aucune',
  allAis: 'Toutes les IA',

  groupDevice: 'Cet appareil',
  books: 'Livres',

  groupManage: 'Gérer le compte',
  manageAccount: 'E-mail, mot de passe et profil',
  deleteLocalData: 'Supprimer les données de ce téléphone',
  deleteLocalConfirmTitle: 'Supprimer les données de ce téléphone ?',
  deleteLocalConfirmMessage:
    'Les livres, les fichiers audio, les textes, les flashcards, les couvertures, ta progression, tes XP, ta série, tes réglages et les clés de tes IA connectées sont supprimés de ce téléphone.',
};
