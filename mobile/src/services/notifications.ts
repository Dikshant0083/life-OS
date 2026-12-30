import { Alert, Linking, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { api } from '@/services/api';
import { allow } from '@/services/permissions';

const supported = Platform.OS !== 'web';

if (supported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

const createChannel = () =>
  Notifications.setNotificationChannelAsync('default', { name: 'Reminders', importance: Notifications.AndroidImportance.HIGH });

const ringAt = (title: string, body: string, at: Date) =>
  Notifications.scheduleNotificationAsync({
    content: { title, body },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: 'default' },
  });

export async function showNow(title: string, body: string): Promise<void> {
  await createChannel();
  await Notifications.scheduleNotificationAsync({ content: { title, body }, trigger: { channelId: 'default' } });
}

// One at a time, or an older run could put back what a newer one removed
let last: Promise<void> = Promise.resolve();

/** Hands the next two weeks of reminders to the phone, so they ring without internet or a server. */
export function scheduleReminders(): Promise<void> {
  last = last.catch(() => {}).then(async () => {
    const reminders = await api.getReminders();
    if (!supported) return;
    await createChannel(); // Android 13+ only shows the permission prompt once a channel exists
    const granted = await allow(Notifications.getPermissionsAsync, Notifications.requestPermissionsAsync);
    if (!granted) return;
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const { title, body, at } of reminders) {
      await ringAt(title, body, new Date(at));
    }
  });
  return last;
}

/** Sets the alarm of a task just saved, before the full list comes from the server: the app may be closed right away. */
export function remindOfTask(title: string, at: Date): Promise<void> {
  last = last.catch(() => {}).then(async () => {
    if (!supported || at <= new Date()) return;
    await createChannel();
    const granted = await allow(Notifications.getPermissionsAsync, Notifications.requestPermissionsAsync);
    if (granted) return void (await ringAt('Task reminder', title, at));
    Alert.alert('Notifications are off', 'Your task is saved, but the phone cannot remind you until you allow notifications for LifeOS.', [
      { text: 'Not now', style: 'cancel' },
      { text: 'Open settings', onPress: () => Linking.openSettings() },
    ]);
  });
  return last;
}

/** A signed-out phone must not keep ringing for the old account. */
export async function clearReminders(): Promise<void> {
  await last.catch(() => {});
  if (supported) await Notifications.cancelAllScheduledNotificationsAsync();
}
