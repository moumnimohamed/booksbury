import type { ParseKeys } from 'i18next';

/** The Chrome extension's web page. Empty until it is published: the Home card then says it is coming soon. */
export const EXTENSION_WEBSITE_URL = '';

/** How the Chrome extension works, told the same way in the onboarding and on Home. Text keys, read with `t`. */
export const EXTENSION_STEPS = [
  { titleKey: 'extension.stepSaveTitle', detailKey: 'extension.stepSaveDetail' },
  { titleKey: 'extension.stepPracticeTitle', detailKey: 'extension.stepPracticeDetail' },
  { titleKey: 'extension.stepPictureTitle', detailKey: 'extension.stepPictureDetail' },
] as const satisfies readonly { titleKey: ParseKeys; detailKey: ParseKeys }[];
