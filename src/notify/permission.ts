import * as Notifications from 'expo-notifications';

export type NotifyState = 'on' | 'off' | 'unasked';

export async function notifyState(): Promise<NotifyState> {
  const now = await Notifications.getPermissionsAsync();
  return now.granted ? 'on' : now.canAskAgain ? 'unasked' : 'off';
}

/** Whether DayBook may notify; asks the first time. */
export async function canNotify(): Promise<boolean> {
  const state = await notifyState();
  if (state !== 'unasked') return state === 'on';
  return (await Notifications.requestPermissionsAsync()).granted;
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});
