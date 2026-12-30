import { AppState } from 'react-native';

type Answer = Promise<{ granted: boolean }>;

/**
 * Asks only when the permission is missing. Android keeps one question at a time and can lose its answer,
 * so this also goes on when the user is back in the app, or when no question opened at all.
 */
export async function allow(get: () => Answer, ask: () => Answer): Promise<boolean> {
  if ((await get()).granted) return true;
  let stop = () => {};
  const back = new Promise<void>((done) => {
    const sub = AppState.addEventListener('change', (state) => state === 'active' && setTimeout(done, 1000));
    const timer = setTimeout(() => AppState.currentState === 'active' && done(), 4000);
    stop = () => {
      sub.remove();
      clearTimeout(timer);
    };
  });
  try {
    await Promise.race([ask(), back]);
  } finally {
    stop();
  }
  return (await get()).granted;
}
