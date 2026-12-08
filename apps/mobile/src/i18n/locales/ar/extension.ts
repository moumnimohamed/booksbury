import type { extension as source } from '../en/extension';
import type { LocaleOf } from '../shape';

export const extension: LocaleOf<typeof source> = {
  title: 'دنكي لمتصفح Chrome',
  tagline: 'تعلم من كل ما تقرؤه على الويب.',
  getExtension: 'احصل على الإضافة',
  comingSoon: 'موقع الإضافة قادم قريبًا.',
  stepSaveTitle: 'انقر للحفظ',
  stepSaveDetail: 'انقر مرتين على كلمة أو حدد عبارة في أي موقع، ثم اضغط على الزر الأصفر.',
  stepPracticeTitle: 'تدرب بالبطاقات التعليمية',
  stepPracticeDetail: 'كل كلمة تحفظها تنتظرك في بطاقاتك التعليمية، جاهزة متى شئت.',
  stepPictureTitle: 'شاهدها في صورة',
  stepPictureDetail: 'يرسم الذكاء الاصطناعي صورة لكل بطاقة، وعند قلبها تظهر ترجمتها.',
  stepLabel: 'الخطوة {{number}}، {{title}}. {{detail}}',
};
