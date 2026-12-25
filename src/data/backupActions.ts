// "Back up" and "Restore" for the planner, shared by its Settings tab and DayBook's.
import { Alert } from 'react-native';

import { startOfDay } from '../domain/lifecycle';
import { restoreFlow } from '../domain/settings';
import { toISODate } from '../lib/dates';
import { pickBackup, shareBackup } from './backupFiles';
import { importFromPhone } from './calendarSync';
import type { Store } from './store';

export const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export async function backUpPlanner(store: Store): Promise<void> {
  try {
    await shareBackup(store.getState());
  } catch (e) {
    Alert.alert('Backup failed', message(e));
  }
}

export async function restorePlanner(store: Store): Promise<void> {
  let step;
  try {
    step = restoreFlow(await pickBackup());
  } catch (e) {
    Alert.alert('Not restored', message(e));
    return;
  }
  if (step.kind === 'cancelled') return;
  if (step.kind === 'error') {
    Alert.alert('Not restored', step.message);
    return;
  }
  const { state, summary } = step;
  Alert.alert('Restore this backup?', `Replace everything in your planner with this backup? It has ${summary}.`, [
    { text: 'Cancel', style: 'cancel' },
    {
      text: 'Replace',
      style: 'destructive',
      onPress: async () => {
        try {
          await store.replace(startOfDay(state, toISODate(new Date())));
          // DayBook needs its own calendar permission; asking now keeps imported events up to date.
          if (state.calendar.imported) await importFromPhone(store, new Date()).catch((e) => console.warn('Calendar sync failed', e));
          Alert.alert('Restored', `Loaded ${summary}.`);
        } catch (e) {
          Alert.alert('Restore failed', message(e));
        }
      },
    },
  ]);
}
