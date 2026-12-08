import type { mascot as source } from '../en/mascot';
import type { LocaleOf } from '../shape';

export const mascot: LocaleOf<typeof source> = {
  moodNeutral: 'الحمار دنكي، مبتسم',
  moodHappy: 'الحمار دنكي، سعيد',
  moodCelebrate: 'الحمار دنكي، يهتف فرحًا',
  moodOops: 'الحمار دنكي، مرتبك',
  moodThinking: 'الحمار دنكي، يفكر',
  moodSleepy: 'الحمار دنكي، نعسان',
  moodSad: 'الحمار دنكي، حزين',
  moodGrumpy: 'الحمار دنكي، متجهم',
};
