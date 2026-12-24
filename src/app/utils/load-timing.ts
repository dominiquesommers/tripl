const APP_STARTED_AT = typeof performance !== 'undefined' ? performance.now() : 0;

export function startLoadTimer(): number {
  return typeof performance !== 'undefined' ? performance.now() : 0;
}

export function logLoadTiming(stage: string, details: Record<string, unknown> = {}, startedAt?: number): void {
  if (typeof window === 'undefined' || typeof performance === 'undefined') return;

  const now = performance.now();
  const elapsedMs = Math.round((now - APP_STARTED_AT) * 10) / 10;
  const durationMs = startedAt === undefined ? undefined : Math.round((now - startedAt) * 10) / 10;
  // console.info(`[load-timing +${elapsedMs}ms] ${stage}`, {
  //   ...details,
  //   ...(durationMs === undefined ? {} : { durationMs })
  // });
}
