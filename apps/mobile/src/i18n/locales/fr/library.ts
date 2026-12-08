import type { library as source } from '../en/library';
import type { LocaleOf } from '../shape';

export const library: LocaleOf<typeof source> = {
  title: 'Bibliothèque',
  sectionBooks: 'Livres',
  sectionFlashcards: 'Flashcards',
  filterAll: 'Tous',
  filterSaved: 'Enregistrés',
  filterInProgress: 'En cours',
  filterFinished: 'Terminés',
  emptyTitle: 'Aucun livre pour l’instant',
  emptyBody: 'Les livres que tu ajoutes depuis l’Accueil ou la Recherche apparaissent ici.',
  emptyFilter: 'Rien dans « {{filter}} »',
  studyFlashcards: 'Réviser les flashcards',
  addFlashcard: 'Ajouter une flashcard',
  addBook: 'Ajouter un livre',
  addMenuLabel: 'Ajouter ou réviser',
  signInToAddFlashcards: 'Connecte-toi pour ajouter des flashcards. Elles sont enregistrées dans ton compte.',
};
