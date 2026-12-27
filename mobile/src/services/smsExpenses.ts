import { PermissionsAndroid } from 'react-native';
import { device, Sms } from '../../modules/lifeos-device';
import { api } from '@/services/api';
import { parseBankSms } from '@/services/bankSms';
import { useAppStore } from '@/store/useAppStore';
import { localDate, parseLocalDate } from '@/theme/tokens';

const READ_SMS = 'android.permission.READ_SMS';

/** Holds the time of the last message read, per account, so a deleted entry does not come back. */
const key = () => `sms:${useAppStore.getState().user?.id}`;

export const isSmsOn = () => Boolean(device?.getString(key()));

/** False when the user or Android refused access to messages. */
export async function turnSmsOn(): Promise<boolean> {
  if ((await PermissionsAndroid.request(READ_SMS)) !== 'granted') return false;
  const now = new Date();
  device?.setString(key(), String(new Date(now.getFullYear(), now.getMonth(), 1).getTime()));
  return true;
}

export const turnSmsOff = () => device?.setString(key(), null);

let running: Promise<number> | null = null;

/** Adds the payments from new bank messages to Expenses and says how many. Only amount, name and date leave the phone. */
export const syncSms = (): Promise<number> => (running ??= readNew().finally(() => (running = null)));

/** Saves the payment in one message, if there is one. The server keeps a bank reference only once. */
async function savePayment(sms: Sms): Promise<number> {
  const payment = parseBankSms(sms);
  if (!payment) return 0;
  await api.saveExpense({ ...payment, spentOn: localDate(new Date(sms.date)) });
  return 1;
}

/** Reads the bank messages of an earlier month ("2026-11") that are still on the phone. */
export async function readSmsMonth(month: string): Promise<number> {
  if (!device || !isSmsOn()) return 0;
  let found = 0;
  for (const sms of await device.readSms(parseLocalDate(`${month}-01`).getTime() - 1)) {
    if (!localDate(new Date(sms.date)).startsWith(month)) break; // oldest first, so the month is over
    found += await savePayment(sms);
  }
  return found;
}

async function readNew(): Promise<number> {
  const storeKey = key();
  const since = device?.getString(storeKey);
  if (!device || !since || useAppStore.getState().offlineDemoMode) return 0;
  if (!(await PermissionsAndroid.check(READ_SMS))) return 0;
  let added = 0;
  for (const sms of await device.readSms(Number(since))) {
    added += await savePayment(sms);
    if (key() !== storeKey || !device.getString(storeKey)) break; // signed out or turned off meanwhile
    device.setString(storeKey, String(sms.date)); // after saving, so a lost connection continues from here
  }
  return added;
}
