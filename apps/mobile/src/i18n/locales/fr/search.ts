import type { search as source } from '../en/search';
import type { LocaleOf } from '../shape';

export const search: LocaleOf<typeof source> = {
  title: 'Recherche',
  placeholder: 'Livres, auteurs ou lien YouTube',
  clear: 'Effacer la recherche',
  pasteLinkTitle: 'Colle un lien YouTube',
  pasteLinkHint: 'On le transforme en livre avec son texte',
  importVideo: 'Importer cette vidéo',
  inLibrary: 'Dans ta bibliothèque',
  freeAudiobooks: 'Livres audio gratuits',
  failedTitle: 'La recherche a échoué',
  noResultsTitle: 'Aucun résultat',
  noResultsBody: 'Rien ne correspond à « {{query}} ».',
  genreFailedTitle: 'Impossible de charger les livres',
  genreEmptyTitle: 'Rien trouvé',
};
