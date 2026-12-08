import type { stats as source } from '../en/stats';
import type { LocaleOf } from '../shape';

export const stats: LocaleOf<typeof source> = {
  title: 'التقدم',
  periodWeek: 'أسبوع',
  periodMonth: 'شهر',
  periodYear: 'سنة',
  countKnown_zero: 'معروفة',
  countKnown_one: 'معروفة',
  countKnown_two: 'معروفتان',
  countKnown_few: 'معروفة',
  countKnown_many: 'معروفة',
  countKnown_other: 'معروفة',
  countLearning: 'قيد التعلم',
  countToReview: 'للمراجعة',
  countCards_zero: 'بطاقات',
  countCards_one: 'بطاقة',
  countCards_two: 'بطاقتان',
  countCards_few: 'بطاقات',
  countCards_many: 'بطاقة',
  countCards_other: 'بطاقة',
  loadError: 'تعذرت قراءة الإحصاءات.',
  empty: 'اسحب بعض البطاقات وسيظهر تقدمك هنا.',
  studyNow: 'ادرس الآن',
  gainedEmpty: 'تذكر كلمة في ثلاث جلسات متتالية فتنضم إلى هذه القائمة.',

  newWordsKnown: 'كلمات جديدة معروفة',
  newWordsKnownTotal: 'كلمات جديدة معروفة ({{total}})',
  stillToRemember: 'لم تحفظ بعد',
  stillToRememberTotal: 'لم تحفظ بعد ({{total}})',
  noChangeWeek: 'لا تغيير هذا الأسبوع',
  noChangeMonth: 'لا تغيير خلال 5 أسابيع',
  noChangeYear: 'لا تغيير هذه السنة',
  // U+2066 and U+2069 keep "+3" left to right inside the Arabic sentence. Without them the sign lands after the number.
  changeWeek: 'هذا الأسبوع: ⁦{{change}}⁩',
  changeMonth: 'خلال 5 أسابيع: ⁦{{change}}⁩',
  changeYear: 'هذه السنة: ⁦{{change}}⁩',

  thisWeek: 'هذا الأسبوع',
  seeMore: 'عرض المزيد',
  weekEmpty: 'اسحب بعض البطاقات في الدراسة وسيظهر أسبوعك هنا.',
};
