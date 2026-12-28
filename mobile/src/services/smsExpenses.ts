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

/** Saves the payments in these messages together and says how many there were. The server keeps a bank reference only once. */
async function savePayments(messages: Sms[]): Promise<number> {
  const payments = messages.flatMap((sms) => {
    const payment = parseBankSms(sms);
    return payment ? [{ ...payment, spentOn: localDate(new Date(sms.date)) }] : [];
  });
  if (payments.length) await api.saveExpenses(payments);
  return payments.length;
}

/** The server takes at most 200 payments at once. */
const chunks = (messages: Sms[]) =>
  Array.from({ length: Math.ceil(messages.length / 200) }, (_, i) => messages.slice(i * 200, (i + 1) * 200));

/** Reads the bank messages of an earlier month ("2026-11") that are still on the phone. */
export async function readSmsMonth(month: string): Promise<number> {
  if (!device || !isSmsOn()) return 0;
  const messages = await device.readSms(parseLocalDate(`${month}-01`).getTime() - 1);
  let found = 0;
  for (const some of chunks(messages.filter((sms) => localDate(new Date(sms.date)).startsWith(month)))) {
    found += await savePayments(some);
  }
  return found;
}

async function readNew(): Promise<number> {
  const storeKey = key();
  const since = device?.getString(storeKey);
  if (!device || !since || useAppStore.getState().offlineDemoMode) return 0;
  if (!(await PermissionsAndroid.check(READ_SMS))) return 0;
  let added = 0;
  for (const some of chunks(await device.readSms(Number(since)))) {
    added += await savePayments(some);
    if (key() !== storeKey || !device.getString(storeKey)) break; // signed out or turned off meanwhile
    device.setString(storeKey, String(some[some.length - 1].date)); // after saving, so a lost connection continues from here
  }
  return added;
}
