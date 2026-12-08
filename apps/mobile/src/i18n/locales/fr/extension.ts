import type { extension as source } from '../en/extension';
import type { LocaleOf } from '../shape';

export const extension: LocaleOf<typeof source> = {
  title: 'Dunkey pour Chrome',
  tagline: 'Apprends avec tout ce que tu lis sur le web.',
  getExtension: 'Obtenir l’extension',
  comingSoon: 'Le site de l’extension arrive bientôt.',
  stepSaveTitle: 'Clique pour enregistrer',
  stepSaveDetail: 'Double-clique sur un mot ou sélectionne une expression sur n’importe quel site, puis appuie sur le bouton jaune.',
  stepPracticeTitle: 'Entraîne-toi avec tes flashcards',
  stepPracticeDetail: 'Chaque mot enregistré t’attend dans tes flashcards, prêt quand tu veux.',
  stepPictureTitle: 'Vois-le en image',
  stepPictureDetail: 'L’IA peint une image pour chaque carte, et en la retournant tu vois sa traduction.',
  stepLabel: 'Étape {{number}}, {{title}}. {{detail}}',
};
