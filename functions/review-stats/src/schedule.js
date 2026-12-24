/** The weekly occurrence that became due in this hourly run, in the learner's time zone. */
export const occurrenceAt = (now, settings) => {
  const timeZone = settings.timezone || 'UTC';
  let parts;
  try {
    parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone, hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: '2-digit', minute: '2-digit',
    }).formatToParts(now).map((part) => [part.type, part.value]));
  } catch { return null; }
  const [hour, minute] = String(settings.reminderTime).split(':').map(Number);
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  const localNow = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute));
  for (const offset of [0, -1]) {
    const targetDay = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day) + offset));
    const weekday = (targetDay.getUTCDay() + 6) % 7 + 1;
    if (weekday !== settings.reminderWeekday) continue;
    const target = Date.UTC(targetDay.getUTCFullYear(), targetDay.getUTCMonth(), targetDay.getUTCDate(), hour, minute);
    const since = (localNow - target) / 60_000;
    if (since >= 0 && since <= 70) return `${targetDay.toISOString().slice(0, 10)}_${settings.reminderTime}`;
  }
  return null;
};
