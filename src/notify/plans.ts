// Sets the reminders about coming plans and birthdays. Which ones comes from domain/planReminders.ts.
import * as Notifications from 'expo-notifications';

import { planReminders } from '../domain/planReminders';
import type { AppState } from '../domain/types';
import { canNotify } from './permission';

const PREFIX = 'plan:';
let last = '';
let queue: Promise<void> = Promise.resolve();

/** Brings the phone's waiting reminders in line with the plans. Calls run one after another; no change, no work. */
export function syncPlanReminders(s: AppState, now: Date): Promise<void> {
  queue = queue.catch(() => {}).then(() => sync(s, now));
  return queue;
}

async function sync(s: AppState, now: Date): Promise<void> {
  const wanted = planReminders(s, now);
  const key = JSON.stringify(wanted);
  if (key === last) return;
  if (wanted.length && !(await canNotify())) return;
  const keep = new Set(wanted.map((r) => r.id));
  const waiting = await Notifications.getAllScheduledNotificationsAsync();
  const stale = waiting.filter((n) => n.identifier.startsWith(PREFIX) && !keep.has(n.identifier));
  await Promise.all(stale.map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
  // The same identifier replaces the one that was there.
  for (const r of wanted) {
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: { title: r.title, body: r.body, data: { href: r.href } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at },
    });
  }
  last = key;
}
