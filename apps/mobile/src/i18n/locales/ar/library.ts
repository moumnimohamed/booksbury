import type { library as source } from '../en/library';
import type { LocaleOf } from '../shape';

export const library: LocaleOf<typeof source> = {
  title: 'المكتبة',
  sectionBooks: 'الكتب',
  sectionFlashcards: 'البطاقات',
  filterAll: 'الكل',
  filterSaved: 'المحفوظة',
  filterInProgress: 'قيد الاستماع',
  filterFinished: 'المكتملة',
  emptyTitle: 'لا توجد كتب بعد',
  emptyBody: 'الكتب التي تضيفها من الرئيسية أو البحث تظهر هنا.',
  emptyFilter: 'لا شيء في «{{filter}}»',
  studyFlashcards: 'مراجعة البطاقات',
  addFlashcard: 'إضافة بطاقة',
  addBook: 'إضافة كتاب',
  addMenuLabel: 'إضافة أو مراجعة',
  signInToAddFlashcards: 'سجل الدخول لإضافة البطاقات. يتم حفظها في حسابك.',
};
