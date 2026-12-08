import type { mascot as source } from '../en/mascot';
import type { LocaleOf } from '../shape';

export const mascot: LocaleOf<typeof source> = {
  moodChill: 'Dunkey l’âne, détendu',
  moodHappy: 'Dunkey l’âne, content',
  moodCheer: 'Dunkey l’âne, tout joyeux',
  moodSleepy: 'Dunkey l’âne, ensommeillé',
};
