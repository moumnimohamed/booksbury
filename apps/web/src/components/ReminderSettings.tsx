import { useEffect, useState } from 'react';
import type { RemoteUserSettings } from '@booksbury/shared';
import { loadRemoteReminder } from '@/lib/appwrite';
import { flushLearning, loadLearning, queueReminder } from '@/lib/webLearning';
import { canUseWebPush, disableWebPush, enableWebPush } from '@/lib/webPush';

const initial = (): RemoteUserSettings => ({ reminderEnabled: false, reminderWeekday: 7, reminderTime: '19:00',
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', reminderPromptShown: false, updatedAt: 0 });

export function ReminderSettings({ uid, language }: { uid: string; language: string }) {
  const [form, setForm] = useState<RemoteUserSettings>(initial);
  const [status, setStatus] = useState<'loading' | 'ready' | 'saving' | 'error'>('loading');
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState('');
  const [browserSubscribed, setBrowserSubscribed] = useState(false);

  useEffect(() => {
    let active = true;
    void loadRemoteReminder(uid).then((saved) => { if (active) { if (saved) setForm(saved); setStatus('ready'); } })
      .catch(() => { if (active) { setNotice('Could not load reminder settings.'); setStatus('error'); } });
    if ('serviceWorker' in navigator) void navigator.serviceWorker.getRegistration('/sw.js')
      .then((registration) => registration?.pushManager.getSubscription()).then((subscription) => { if (active) setBrowserSubscribed(!!subscription); });
    return () => { active = false; };
  }, [uid, revision]);

  const weekdays = Array.from({ length: 7 }, (_, index) => ({
    value: index + 1,
    name: new Intl.DateTimeFormat(language, { weekday: 'long', timeZone: 'UTC' }).format(Date.UTC(2024, 0, index + 1)),
  }));

  async function save() {
    if (status !== 'ready') return;
    setStatus('saving'); setNotice('');
    try {
      if (form.reminderEnabled && canUseWebPush()) await enableWebPush(uid, language);
      else await disableWebPush();
      const updated: RemoteUserSettings = { ...form, reminderPromptShown: true,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', updatedAt: Date.now() };
      queueReminder(uid, updated);
      await flushLearning(uid);
      const pending = loadLearning(uid).outbox.some((item) => item.kind === 'settings');
      setBrowserSubscribed(form.reminderEnabled && canUseWebPush());
      setForm(updated);
      setNotice(pending ? 'Saved on this browser; the schedule will sync when Appwrite is available.'
        : form.reminderEnabled && !canUseWebPush() ? 'Weekly schedule saved. Browser push needs an HTTPS site and a public push key.'
          : form.reminderEnabled ? 'Weekly browser reminder saved.' : 'Weekly reminder turned off.');
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Could not save the reminder.'); }
    finally { setStatus('ready'); }
  }

  return <section className="settings-card">
    <div className="section-heading"><div><h2>Weekly reminder</h2><p className="muted">The same day and time used by the mobile app.</p></div></div>
    <div className="setting-row"><div><strong>Remind me to review</strong><small>Only when words are waiting in your weekly deck</small></div>
      <input type="checkbox" checked={form.reminderEnabled} disabled={status !== 'ready'}
        onChange={(event) => setForm((current) => ({ ...current, reminderEnabled: event.target.checked }))} /></div>
    {form.reminderEnabled && <>
      <div className="setting-row"><label>Day
        <select value={form.reminderWeekday} onChange={(event) => setForm((current) => ({ ...current, reminderWeekday: Number(event.target.value) }))}>
          {weekdays.map((item) => <option key={item.value} value={item.value}>{item.name}</option>)}
        </select></label>
        <label>Time <input type="time" value={form.reminderTime} onChange={(event) => setForm((current) => ({ ...current, reminderTime: event.target.value }))} /></label>
      </div>
      {!canUseWebPush() && <p className="muted">Browser push needs an HTTPS site and its public push key. On iPhone, add Booksbury to your Home Screen first.</p>}
      {browserSubscribed && <p className="muted">This browser is subscribed.</p>}
    </>}
    {notice && <p role="status">{notice}</p>}
    {status === 'error' && <button className="secondary-btn" type="button" onClick={() => {
      setStatus('loading'); setNotice(''); setRevision((value) => value + 1);
    }}>Try again</button>}
    <button className="primary-btn" type="button" disabled={status !== 'ready'} onClick={() => void save()}>
      {status === 'saving' ? 'Saving…' : 'Save reminder'}
    </button>
  </section>;
}
