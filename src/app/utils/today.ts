import { computed, signal } from '@angular/core';

const DAY_MS = 86_400_000;

function utcMidnight(): number {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d.getTime();
}

const ms = signal(utcMidnight());

/** Today at 00:00 UTC. Updates itself when the day rolls over. */
export const todayUtc = computed(() => new Date(ms()));

function scheduleNextRollover() {
  const wait = Math.max(ms() + DAY_MS - Date.now(), 1000);
  setTimeout(() => {
    ms.set(utcMidnight());
    scheduleNextRollover();
  }, wait);
}

if (typeof window !== 'undefined') {
  scheduleNextRollover();
  // Timers are throttled in background tabs and during sleep, so re-check on return.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) ms.set(utcMidnight());
  });
}