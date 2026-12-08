import type { onboarding as source } from '../en/onboarding';
import type { LocaleOf } from '../shape';

export const onboarding: LocaleOf<typeof source> = {
  welcomeTitle: 'سلام! أنا دنكي',
  welcomeTitleNamed: 'سلام {{name}}! أنا دنكي',
  welcomeSubtitle: 'التعلم للكسالى. استمع إلى الكتب، التقط الكلمات، واترك الباقي لي.',

  memoryTitle: 'أثر تفوق الصورة',
  memorySubtitle: 'يتذكر دماغك الصور أفضل بكثير من الكلمات وحدها. كل بطاقة في دنكي تجمع كلمة وصورة.',
  memorySampleWord: 'تفاحة',
  memoryWordAlone: 'كلمة وحدها',
  memoryRemembered: 'في الذاكرة',

  chromeTitle: 'كيف يعمل في Chrome',
  chromeSampleSentence: 'القطة تنام في الشمس.',
  chromeSceneLabel: 'في Chrome، يتم التقاط الجملة «{{sentence}}» وتصل إلى هاتفك كبطاقة تعليمية مع صورة',
  chromeYourCards: 'بطاقاتك',

  progressTitle: 'شاهد تقدمك',
  progressSubtitle: 'كل سحبة لها قيمة. شاهد الكلمات التي كسبتها كل أسبوع وشهر وسنة.',
  // One letter per day, as on the real chart (utils/statsSeries.ts): the full names do not fit under the bars.
  dayMon: 'ن',
  dayTue: 'ث',
  dayWed: 'ر',
  dayThu: 'خ',
  dayFri: 'ج',
  daySat: 'س',
  daySun: 'ح',

  accountTitle: 'احفظ بطاقاتك بأمان',
  accountSubtitle: 'الحساب يحفظ بطاقاتك التعليمية على كل هاتف وفي Chrome. تحتاج إليه للاستماع وإنشاء البطاقات.',
  accountButton: 'إنشاء حساب أو تسجيل الدخول',
  accountSheetReason: 'أنشئ حسابًا أو سجل الدخول لتحفظ بطاقاتك التعليمية.',
  accountLater: 'أو تابع وافعل ذلك لاحقًا.',
  accountSignedIn: 'تم تسجيل الدخول',
  accountSignedInAs: 'تم تسجيل الدخول باسم {{name}}',

  genresTitle: 'اختر أنواع كتبك',
  genresSubtitle: 'رفوفك في الرئيسية تتبعها. يمكنك تغييرها لاحقًا من الملف الشخصي.',

  picturesTitle: 'من يرسم صورك؟',
  picturesSubtitle: 'أدوات الذكاء الاصطناعي المجانية تعمل الآن لكنها بطيئة. اربط أداتك الخاصة لتحصل على صور سريعة، وتدفع عن كل صورة من حسابك.',
  picturesSampleWord: 'منارة',
  picturesSampleLabel: 'منارة على كثيب رملي بجانب البحر، رسمها الذكاء الاصطناعي',
  picturesPaintedBy: 'من رسم {{ai}}',

  pageOf_zero: 'الصفحة {{page}} من {{count}}',
  pageOf_one: 'الصفحة {{page}} من {{count}}',
  pageOf_two: 'الصفحة {{page}} من {{count}}',
  pageOf_few: 'الصفحة {{page}} من {{count}}',
  pageOf_many: 'الصفحة {{page}} من {{count}}',
  pageOf_other: 'الصفحة {{page}} من {{count}}',
  nextPage: 'الصفحة التالية',
  getStarted: 'ابدأ الآن',

  editGenresTitle: 'اختر أنواع الكتب المفضلة لديك',
  editGenresSubtitle: 'رفوفك في الرئيسية تتبعها.',
  editGenresEmpty: 'يلا! اختر أنواع كتبك.',
  editGenresEmptyNamed: 'يلا يا {{name}}! اختر أنواع كتبك.',
  editGenresPicked: 'مزيان! ذوقك جميل.',
  editGenresPickedNamed: 'مزيان يا {{name}}! ذوقك جميل.',
};
