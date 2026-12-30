import { dehydrate, hydrate, QueryClient } from '@tanstack/react-query';
import { device } from '../../modules/lifeos-device';

const KEY = 'screens';
export const KEEP_SCREENS = 7 * 24 * 60 * 60_000;
const SKIP = ['bill-files', 'bill-file', 'limits']; // photos are big; limits come from the phone itself

/** Keeps what the screens last showed, so the app opens with it while the server answers. */
export function saveScreens(qc: QueryClient, userId: string): void {
  const state = dehydrate(qc, { shouldDehydrateQuery: (q) => q.state.data !== undefined && q.state.dataUpdatedAt > Date.now() - KEEP_SCREENS && !SKIP.includes(String(q.queryKey[0])) });
  device?.setString(KEY, JSON.stringify({ userId, state: { queries: state.queries } }));
}

export function restoreScreens(qc: QueryClient, userId: string): void {
  try {
    const saved = JSON.parse(device?.getString(KEY) ?? 'null');
    if (saved?.userId === userId) hydrate(qc, saved.state);
  } catch {
    forgetScreens(); // unreadable, for example after an update of the app
  }
}

export const forgetScreens = () => device?.setString(KEY, null);
