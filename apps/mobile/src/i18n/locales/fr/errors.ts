import type { errors as source } from '../en/errors';
import type { LocaleOf } from '../shape';

export const errors: LocaleOf<typeof source> = {
  youtubeInvalidUrl: 'Ce lien ne ressemble pas à un lien de vidéo YouTube.',
  youtubeNotFound: 'Aucune vidéo trouvée pour ce lien, ou elle a été supprimée.',
  youtubePrivate: 'Cette vidéo est privée ou soumise à une limite d’âge.',
  youtubeUnavailable: 'Cette vidéo ne peut pas être lue.',
  youtubeNoAudio: 'YouTube ne propose pas d’audio téléchargeable pour cette vidéo.',
  youtubeNoCaptions: 'Cette vidéo n’a pas de sous-titres, il n’y a donc pas de texte à récupérer.',
  youtubeRateLimited: 'YouTube limite les demandes de sous-titres. Réessaie dans quelques minutes.',
  youtubeNetwork: 'Impossible de joindre YouTube. Vérifie ta connexion.',
  youtubeUnknown: 'YouTube a répondu de façon inattendue.',
  youtubeCaptionsStatus: 'YouTube a répondu par une erreur ({{status}}) pour les sous-titres.',
  noBookFound: 'Aucun livre trouvé. Vérifie ta connexion et réessaie.',

  downloadStatus: 'YouTube a répondu par une erreur ({{status}}) pendant le téléchargement.',
  downloadIncomplete: 'YouTube a envoyé une partie incomplète de l’audio.',
  downloadInterrupted: 'Le téléchargement a été interrompu. Vérifie ta connexion et réessaie.',
  audioNotDownloaded: 'L’audio n’a pas pu être téléchargé.',
  audioDownloadUnavailable: 'Le téléchargement de l’audio n’est pas disponible sur cette plateforme.',
  localFilesUnavailable: 'Les fichiers locaux ne sont pas disponibles sur cette plateforme.',
  fileNotCopied: 'Le fichier n’a pas pu être copié dans l’application.',
  linkIncomplete: 'Saisis un lien complet, qui commence par https://',
  linkNotHttp: 'Seuls les liens http et https peuvent être lus.',
  linkIsYoutube: 'Les liens YouTube ne sont pas des fichiers audio. Télécharge plutôt l’audio depuis YouTube.',

  audioFileMissing: 'Le fichier audio de ce livre est introuvable. Associe-le de nouveau.',
  bookHasNoAudio: 'Ce livre n’a pas encore d’audio. Associe un fichier audio ou un lien.',
  audioNotOpened: 'L’audio n’a pas pu être ouvert.',

  textNotExtracted: 'Le texte n’a pas pu être extrait.',
  textNotMade: 'Le texte n’a pas pu être créé.',
  speechNeedsInstalledApp: 'Créer le texte à partir de l’audio nécessite l’application installée, pas Expo Go.',
  speechNeedsDownloadedAudio: 'Télécharge d’abord l’audio. Le texte est créé à partir de l’audio enregistré sur ce téléphone.',
  speechAudioMissing: 'Le fichier audio de ce livre est introuvable.',
  audioLengthUnknown: 'La durée de l’audio est inconnue.',
  speechModelNotDownloaded: 'Le modèle de reconnaissance vocale n’a pas pu être téléchargé ({{status}}).',

  translationNoAnswer: 'Le service de traduction n’a pas répondu. Vérifie ta connexion et réessaie.',

  readAloudFailed: 'La voix n’a pas pu lire cette phrase.',
  readAloudNeedsBuild: 'La lecture à voix haute demande la dernière version de l’app. Mets-la à jour et réessaie.',
  epubProtected: 'Cet EPUB est protégé (DRM), son texte ne peut pas être lu.',
  epubUnreadable: 'Ce fichier EPUB n’a pas pu être lu.',
  textEmpty: 'Aucun texte à lire n’a été trouvé.',
  textFileType: 'Choisis un fichier .txt ou .epub.',
  textFileTooBig: 'Ce fichier est trop gros pour être importé (30 Mo au maximum).',
};
