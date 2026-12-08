import type { reminder as source } from '../en/reminder';
import type { LocaleOf } from '../shape';

export const reminder: LocaleOf<typeof source> = {
  title: 'التذكير الأسبوعي',
  firstTimeTitle: 'تذكير كل أسبوع؟',
  body: 'مرة في الأسبوع، يخبرك دنكي بعدد الكلمات التي تنتظر المراجعة. لا شيء للمراجعة، لا رسالة.',
  remindMe: 'ذكرني',
  day: 'اليوم',
  time: 'الوقت',
  timeLabel: 'وقت التذكير',
  timeChange: 'وقت التذكير، {{time}}. تغيير',
  notNow: 'ليس الآن',
  notificationsOffTitle: 'الإشعارات متوقفة',
  notificationsOffBody: 'اسمح لـ دنكي بإرسال الإشعارات من إعدادات الهاتف، ثم حاول مجددًا.',
  setTitle: 'تم ضبط التذكير',
  setBody: 'يوم {{day}} من كل أسبوع في {{time}}، عندما تنتظرك كلمات.',

  channelName: 'تذكيرات المراجعة',
  notificationTitle: 'المراجعة الأسبوعية',
  notificationBody_zero: 'لا كلمات للمراجعة. يلا!',
  notificationBody_one: 'لديك كلمة واحدة للمراجعة. يلا!',
  notificationBody_two: 'لديك كلمتان للمراجعة. يلا!',
  notificationBody_few: 'لديك {{count}} كلمات للمراجعة. يلا!',
  notificationBody_many: 'لديك {{count}} كلمة للمراجعة. يلا!',
  notificationBody_other: 'لديك {{count}} كلمة للمراجعة. يلا!',
  notificationBodyNamed_zero: 'يلا {{name}}، لا كلمات للمراجعة.',
  notificationBodyNamed_one: 'يلا {{name}}، لديك كلمة واحدة للمراجعة.',
  notificationBodyNamed_two: 'يلا {{name}}، لديك كلمتان للمراجعة.',
  notificationBodyNamed_few: 'يلا {{name}}، لديك {{count}} كلمات للمراجعة.',
  notificationBodyNamed_many: 'يلا {{name}}، لديك {{count}} كلمة للمراجعة.',
  notificationBodyNamed_other: 'يلا {{name}}، لديك {{count}} كلمة للمراجعة.',
};
