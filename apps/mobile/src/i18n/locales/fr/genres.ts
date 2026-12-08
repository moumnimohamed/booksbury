import type { genres as source } from '../en/genres';
import type { LocaleOf } from '../shape';

export const genres: LocaleOf<typeof source> = {
  drama: 'Théâtre',
  historical: 'Historique',
  fantasy: 'Fantastique',
  novel: 'Roman',
  tragedy: 'Tragédie',
  detective: 'Policier',
  romance: 'Romance',
  horror: 'Horreur',
  scifi: 'Science-fiction',
  children: 'Jeunesse',
  philosophy: 'Philosophie',
  autobiography: 'Autobiographie',
  arabic: 'Auteurs arabes',
  palestine: 'Palestine',
  heritage: 'Classiques',
  stories: 'Nouvelles',
};
