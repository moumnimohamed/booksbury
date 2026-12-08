import type { errors as source } from '../en/errors';
import type { LocaleOf } from '../shape';

// \u2066 and \u2069 (isolates) keep "https://" in its Latin order at the end of a right-to-left line.
export const errors: LocaleOf<typeof source> = {
  youtubeInvalidUrl: 'لا يبدو هذا رابط فيديو على YouTube.',
  youtubeNotFound: 'لا يوجد فيديو لهذا الرابط، أو ربما تم حذفه.',
  youtubePrivate: 'هذا الفيديو خاص أو مقيد بالعمر.',
  youtubeUnavailable: 'لا يمكن تشغيل هذا الفيديو.',
  youtubeNoAudio: 'لم يوفر YouTube صوتًا قابلًا للتنزيل لهذا الفيديو.',
  youtubeNoCaptions: 'لا يحتوي هذا الفيديو على ترجمة نصية، لذلك لا يوجد نص لجلبه.',
  youtubeRateLimited: 'يحد YouTube من طلبات الترجمة النصية. حاول مجددًا بعد بضع دقائق.',
  youtubeNetwork: 'تعذر الوصول إلى YouTube. تحقق من اتصالك.',
  youtubeUnknown: 'رد YouTube بطريقة غير متوقعة.',
  youtubeCaptionsStatus: 'رد YouTube بخطأ ({{status}}) عند طلب الترجمة النصية.',
  noBookFound: 'لم نجد أي كتاب. تحقق من اتصالك وحاول مجددًا.',

  downloadStatus: 'رد YouTube بخطأ ({{status}}) أثناء التنزيل.',
  downloadIncomplete: 'أرسل YouTube جزءًا غير مكتمل من الصوت.',
  downloadInterrupted: 'انقطع التنزيل. تحقق من اتصالك وحاول مجددًا.',
  audioNotDownloaded: 'تعذر تنزيل الصوت.',
  audioDownloadUnavailable: 'تنزيل الصوت غير متاح على هذه المنصة.',
  localFilesUnavailable: 'الملفات المحلية غير متاحة على هذه المنصة.',
  fileNotCopied: 'تعذر نسخ الملف إلى التطبيق.',
  linkIncomplete: 'أدخل رابطًا كاملًا يبدأ بـ \u2066https://\u2069',
  linkNotHttp: 'يمكن تشغيل روابط http و https فقط.',
  linkIsYoutube: 'روابط YouTube ليست ملفات صوتية. قم بتنزيل الصوت من YouTube بدلًا من ذلك.',

  audioFileMissing: 'الملف الصوتي لهذا الكتاب مفقود. أرفقه من جديد.',
  bookHasNoAudio: 'ليس لهذا الكتاب صوت بعد. أرفق ملفًا صوتيًا أو رابطًا.',
  audioNotOpened: 'تعذر فتح الصوت.',

  textNotExtracted: 'تعذر استخراج النص.',
  textNotMade: 'تعذر إنشاء النص.',
  speechNeedsInstalledApp: 'إنشاء النص من الصوت يحتاج إلى التطبيق المثبت، وليس Expo Go.',
  speechNeedsDownloadedAudio: 'قم بتنزيل الصوت أولًا. يتم إنشاء النص من الصوت المحفوظ على هذا الهاتف.',
  speechAudioMissing: 'الملف الصوتي لهذا الكتاب مفقود.',
  audioLengthUnknown: 'مدة الصوت غير معروفة.',
  speechModelNotDownloaded: 'تعذر تنزيل نموذج التعرف على الكلام ({{status}}).',

  translationNoAnswer: 'لم تستجب خدمة الترجمة. تحقق من اتصالك وحاول مجددًا.',

  readAloudFailed: 'تعذر على الصوت قراءة هذه الجملة.',
  readAloudNeedsBuild: 'تتطلب القراءة بصوت عالٍ أحدث إصدار من التطبيق. حدّثه وحاول مجددًا.',
  epubProtected: 'ملف EPUB هذا محمي (DRM)، لذا لا يمكن قراءة نصه.',
  epubUnreadable: 'تعذرت قراءة ملف EPUB هذا.',
  textEmpty: 'لم يُعثر على نص للقراءة.',
  textFileType: 'اختر ملفًا بصيغة ‎.txt أو ‎.epub.',
  textFileTooBig: 'هذا الملف كبير جدًا للاستيراد (30 ميغابايت كحد أقصى).',
};
