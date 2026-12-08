import type { genres as source } from '../en/genres';
import type { LocaleOf } from '../shape';

export const genres: LocaleOf<typeof source> = {
  drama: 'دراما',
  historical: 'تاريخية',
  fantasy: 'خيال',
  novel: 'رواية',
  tragedy: 'مأساة',
  detective: 'بوليسية',
  romance: 'رومانسية',
  horror: 'رعب',
  scifi: 'خيال علمي',
  children: 'أطفال',
  philosophy: 'فلسفة',
  autobiography: 'سيرة ذاتية',
  arabic: 'كتّاب عرب',
  palestine: 'فلسطين',
  heritage: 'تراث',
  stories: 'قصص قصيرة',
};
