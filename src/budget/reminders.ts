// The budget's reminders. What to say comes from budget/core/notifications.ts; this delivers it.
import * as Notifications from 'expo-notifications';

import { buildNotes, todayStr } from '../../budget/core/notifications';
import * as repo from '../../budget/core/repo';

const { SchedulableTriggerInputTypes: Trigger } = Notifications;
const DAILY = 'budget-daily-log';
const MONTH = 'budget-new-month';
const WEEK = 'budget-weekly-report';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

async function allowed(): Promise<boolean> {
  const now = await Notifications.getPermissionsAsync();
  if (now.granted) return true;
  return now.canAskAgain ? (await Notifications.requestPermissionsAsync()).granted : false;
}

/** The repeating reminders, set ahead of time so they arrive with the app closed. */
export async function scheduleReminders(): Promise<void> {
  const s = repo.getSettings();
  await Promise.all([DAILY, MONTH, WEEK].map((id) => Notifications.cancelScheduledNotificationAsync(id)));
  // Before the budget is set up there is nothing to remind about, so don't ask for permission yet.
  if (!s.onboarded || !s.notify_enabled || !(s.notify_daily_log || s.notify_new_month || s.notify_weekly_report)) return;
  if (!(await allowed())) return;

  const [hour, minute] = s.notify_daily_time.split(':').map(Number);
  if (s.notify_daily_log) {
    await Notifications.scheduleNotificationAsync({
      identifier: DAILY,
      content: { title: "Don't forget to log today's expenses 🌙", body: 'Type what you spent, like "coffee 5, lunch 12".' },
      trigger: { type: Trigger.DAILY, hour, minute },
    });
  }
  if (s.notify_new_month) {
    await Notifications.scheduleNotificationAsync({
      identifier: MONTH,
      content: { title: 'New month, new budget 🗓️', body: "Review last month's plan and confirm this month's budget." },
      trigger: { type: Trigger.MONTHLY, day: 1, hour: 9, minute: 0 },
    });
  }
  if (s.notify_weekly_report) {
    await Notifications.scheduleNotificationAsync({
      identifier: WEEK,
      content: { title: 'Your weekly report is ready 🗞️', body: 'See where your money went last week.' },
      // Sunday = 1, Monday = 2.
      trigger: { type: Trigger.WEEKLY, weekday: 2, hour: 9, minute: 0 },
    });
  }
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
  if (!(await allowed())) return;
  const notes = buildNotes();
  // Stamp the day even with nothing to say, so this runs once daily.
  repo.setMeta('last_notified_date', today);
  for (const [i, n] of notes.entries()) {
    await Notifications.scheduleNotificationAsync({
      content: { title: n.title, body: n.body },
      trigger: { type: Trigger.DATE, date: new Date(Date.now() + 2000 + i * 500) },
    });
  }
}
