import { deletePushSubscription, writePushSubscription } from './appwrite';

const publicKey = process.env.NEXT_PUBLIC_WEB_PUSH_PUBLIC_KEY || '';
export const canUseWebPush = () => typeof window !== 'undefined' && window.isSecureContext
  && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !!publicKey;

const keyBytes = (): Uint8Array<ArrayBuffer> => {
  const base64 = publicKey.replaceAll('-', '+').replaceAll('_', '/');
  const raw = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='));
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
};

const subscriptionId = async (endpoint: string): Promise<string> => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint));
  return `p_${Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('').slice(0, 32)}`;
};

export async function enableWebPush(uid: string, locale: string): Promise<void> {
  if (!canUseWebPush()) throw new Error('Web push needs HTTPS and a configured public key. On iPhone, add this site to your Home Screen first.');
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('Allow notifications in your browser settings, then try again.');
  const registration = await navigator.serviceWorker.register('/sw.js');
  const subscription = await registration.pushManager.getSubscription()
    ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes() });
  const json = subscription.toJSON();
  if (!json.keys?.p256dh || !json.keys.auth) throw new Error('The browser did not provide a usable push subscription.');
  await writePushSubscription(uid, await subscriptionId(subscription.endpoint), {
    userId: uid, endpoint: subscription.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth,
    locale, lastSentOccurrence: null, updatedAt: Date.now(),
  });
}

export async function disableWebPush(): Promise<void> {
  if (!('serviceWorker' in navigator)) return;
  const registration = await navigator.serviceWorker.getRegistration('/sw.js');
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return;
  await deletePushSubscription(await subscriptionId(subscription.endpoint)).catch(() => undefined);
  await subscription.unsubscribe();
}
