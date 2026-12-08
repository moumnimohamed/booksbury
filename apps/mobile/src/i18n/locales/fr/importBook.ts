import type { importBook as source } from '../en/importBook';
import type { LocaleOf } from '../shape';

export const importBook: LocaleOf<typeof source> = {
  title: 'Ajouter un livre',
  linkPlaceholder: 'Colle un lien YouTube',
  linkLabel: 'Lien YouTube',
  findVideo: 'Trouver la vidéo',
  openBook: 'Ouvrir le livre',
  addToLibrary: 'Ajouter à la bibliothèque',
  notOpenChannel: 'Cette vidéo ne vient pas d’une chaîne du domaine public. Vérifie que tu as le droit de l’utiliser.',
  audioReady: 'Audio prêt',
  downloadingAudio: 'Téléchargement de l’audio, {{percent}} %',
  invalidLink: 'Ça ne ressemble pas à un lien de vidéo YouTube.',
};
