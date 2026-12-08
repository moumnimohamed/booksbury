import type { importBook as source } from '../en/importBook';
import type { LocaleOf } from '../shape';

export const importBook: LocaleOf<typeof source> = {
  title: 'إضافة كتاب',
  linkPlaceholder: 'الصق رابط YouTube',
  linkLabel: 'رابط YouTube',
  findVideo: 'البحث عن الفيديو',
  openBook: 'فتح الكتاب',
  addToLibrary: 'إضافة إلى المكتبة',
  notOpenChannel: 'هذا الفيديو ليس من قناة للملك العام. تأكد من أنه يحق لك استخدامه.',
  audioReady: 'الصوت جاهز',
  downloadingAudio: 'جارٍ تنزيل الصوت، {{percent}}%',
  invalidLink: 'لا يبدو هذا رابط فيديو على YouTube.',
};
