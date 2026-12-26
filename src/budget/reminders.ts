// The budget's reminders. What to say comes from budget/core/notifications.ts; this delivers it.
import * as Notifications from 'expo-notifications';

import { buildNotes, todayStr } from '../../budget/core/notifications';
import * as repo from '../../budget/core/repo';
import { toISODate } from '../lib/dates';
import { canNotify } from '../notify/permission';
import { type LogTrigger, logTriggers } from './logReminder';

const { SchedulableTriggerInputTypes: Trigger } = Notifications;
const LOG = 'budget-daily-log';
const MONTH = 'budget-new-month';
const WEEK = 'budget-weekly-report';
const OURS = [LOG, MONTH, WEEK];

/** iOS counts weekdays from Sunday = 1; DayBook from Monday = 0. */
const iosWeekday = (weekday: number) => ((weekday + 1) % 7) + 1;

function phoneTrigger(t: LogTrigger): Notifications.NotificationTriggerInput {
  if (t.kind === 'once') return { type: Trigger.DATE, date: t.at };
  if (t.kind === 'weekly') return { type: Trigger.WEEKLY, weekday: iosWeekday(t.weekday), hour: t.hour, minute: t.minute };
  return { type: Trigger.DAILY, hour: t.hour, minute: t.minute };
}

function wanted(now: Date): Notifications.NotificationRequestInput[] {
  const s = repo.getSettings();
  // Before the budget is set up there is nothing to remind about.
  if (!s.onboarded || !s.notify_enabled) return [];
  const weekly = s.notify_log_every === 'weekly';
  const logs = logTriggers(s, repo.loggedOn(toISODate(now)), now).map((t, i) => ({
    identifier: i === 0 ? LOG : `${LOG}:${i}`,
    content: {
      title: weekly ? "Time to log this week's expenses 🌙" : "Don't forget to log today's expenses 🌙",
      body: 'Type what you spent, like "coffee 5, lunch 12".',
      data: { href: '/add' },
    },
    trigger: phoneTrigger(t),
  }));
  const month = {
    identifier: MONTH,
    content: { title: 'New month, new budget 🗓️', body: "Review last month's plan and confirm this month's budget.", data: { href: '/money' } },
    trigger: { type: Trigger.MONTHLY, day: 1, hour: 9, minute: 0 } as const,
  };
  const report = {
    identifier: WEEK,
    content: { title: 'Your weekly report is ready 🗞️', body: 'See where your money went last week.', data: { href: '/money' } },
    trigger: { type: Trigger.WEEKLY, weekday: iosWeekday(0), hour: 9, minute: 0 } as const,
  };
  return [...logs, ...(s.notify_new_month ? [month] : []), ...(s.notify_weekly_report ? [report] : [])];
}

let last = '';
let queue: Promise<void> = Promise.resolve();

/** The budget's waiting reminders, set ahead of time so they arrive with the app closed. No change, no work. */
export function scheduleReminders(): Promise<void> {
  queue = queue.catch(() => {}).then(schedule);
  return queue;
}

async function schedule(): Promise<void> {
  const list = wanted(new Date());
  const key = JSON.stringify(list);
  if (key === last) return;
  if (list.length && !(await canNotify())) return;
  const waiting = await Notifications.getAllScheduledNotificationsAsync();
  const old = waiting.filter((n) => OURS.some((id) => n.identifier === id || n.identifier.startsWith(`${id}:`)));
  await Promise.all(old.map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
  for (const n of list) await Notifications.scheduleNotificationAsync(n);
  last = key;
}

let running: Promise<void> | null = null;

/** Once a day, on opening the app: bills due, payday, categories over budget. Overlapping calls share one pass. */
export function runDailyCheck(): Promise<void> {
  running ??= check().finally(() => {
    running = null;
  });
  return running;
}

async function check(): Promise<void> {
  const s = repo.getSettings();
  if (!s.onboarded || !s.notify_enabled) return;
  const today = todayStr();
  if (repo.getMeta('last_notified_date') === today) return;
  if (!(await canNotify())) return;
  const notes = buildNotes();
  // Stamp the day even with nothing to say, so this runs once daily.
  repo.setMeta('last_notified_date', today);
  for (const [i, n] of notes.entries()) {
    await Notifications.scheduleNotificationAsync({
      content: { title: n.title, body: n.body, data: { href: '/money' } },
      trigger: { type: Trigger.DATE, date: new Date(Date.now() + 2000 + i * 500) },
    });
  }
}
