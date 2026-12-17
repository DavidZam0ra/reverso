export interface CoachUsage {
  readonly planName: string;
  readonly usedTokens: number;
  readonly usedRequests: number;
  readonly quotaTokens: number;
  readonly quotaRequests: number;
}

/** The plan limits tokens and requests: what counts is the one closest to running out. */
export function coachUsagePercent({ usedTokens, usedRequests, quotaTokens, quotaRequests }: CoachUsage): number {
  const percentOf = (used: number, quota: number) => (quota > 0 ? (used / quota) * 100 : 100);
  return Math.min(100, Math.round(Math.max(percentOf(usedTokens, quotaTokens), percentOf(usedRequests, quotaRequests))));
}

/** Quotas start again on the first day of each month, in UTC for everyone. */
export function quotaMonthStart(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}
