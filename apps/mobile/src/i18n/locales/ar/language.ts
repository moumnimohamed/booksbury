import type { language as source } from '../en/language';
import type { LocaleOf } from '../shape';

export const language: LocaleOf<typeof source> = {
  title: 'أي لغة تريد أن تتعلم؟',
  subtitle: 'سيكون التطبيق وكل الكتب بهذه اللغة. يمكنك تغييرها لاحقًا من الملف الشخصي.',
  setting: 'اللغة',
  restartTitle: 'إعادة تشغيل دنكي؟',
  restartMessage: 'يعيد دنكي التشغيل مرة واحدة لتغيير اتجاه القراءة. لن تفقد شيئًا.',
  restartConfirm: 'إعادة التشغيل',
  restartManual: 'أغلق دنكي ثم افتحه من جديد لإكمال تغيير اللغة.',
};
