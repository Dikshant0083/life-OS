import { api } from '@/services/api';
import { useAppStore } from '@/store/useAppStore';

/** Saves focus time to the history when a timer runs out, is stopped, or is replaced. Returns the unsubscribe. */
export function logFocusSessions(): () => void {
  return useAppStore.subscribe(({ focus, offlineDemoMode }, { focus: prev }) => {
    if (focus === prev || !prev.activeTaskTitle || prev.secondsRemaining === 0 || offlineDemoMode) return;
    const ranOut = focus.secondsRemaining === 0;
    const ended = focus.activeTaskId !== prev.activeTaskId || focus.secondsRemaining > prev.secondsRemaining;
    const minutes = Math.floor((prev.totalSeconds - (ranOut ? 0 : prev.secondsRemaining)) / 60);
    if ((ranOut || ended) && minutes > 0) {
      api.addFocusSession(prev.activeTaskTitle, minutes).catch((e) => console.warn('Focus time was not saved:', e));
    }
  });
}
