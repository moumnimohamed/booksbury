import type { search as source } from '../en/search';
import type { LocaleOf } from '../shape';

export const search: LocaleOf<typeof source> = {
  title: 'البحث',
  placeholder: 'كتب، مؤلفون أو رابط YouTube',
  clear: 'مسح البحث',
  pasteLinkTitle: 'الصق رابط YouTube',
  pasteLinkHint: 'نحوله إلى كتاب مع نصه',
  importVideo: 'استيراد هذا الفيديو',
  inLibrary: 'في مكتبتك',
  freeAudiobooks: 'كتب صوتية مجانية',
  failedTitle: 'تعذر البحث',
  noResultsTitle: 'لا توجد نتائج',
  noResultsBody: 'لا شيء يطابق «{{query}}».',
  genreFailedTitle: 'تعذر تحميل الكتب',
  genreEmptyTitle: 'لم يتم العثور على شيء',
};
