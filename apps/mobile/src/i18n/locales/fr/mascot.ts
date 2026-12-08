import type { mascot as source } from '../en/mascot';
import type { LocaleOf } from '../shape';

export const mascot: LocaleOf<typeof source> = {
  moodNeutral: 'Dunkey l’âne, souriant',
  moodHappy: 'Dunkey l’âne, content',
  moodCelebrate: 'Dunkey l’âne, tout joyeux',
  moodOops: 'Dunkey l’âne, oups',
  moodThinking: 'Dunkey l’âne, pensif',
  moodSleepy: 'Dunkey l’âne, ensommeillé',
  moodSad: 'Dunkey l’âne, triste',
  moodGrumpy: 'Dunkey l’âne, grognon',
};
