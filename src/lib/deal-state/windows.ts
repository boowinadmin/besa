/** Agreed 2026-12-10: short windows, fast delivery. */
export const LIVE_WINDOW_HOURS = { story: 24, feed: 48, other: 24 } as const;
export const SERVICE_REVIEW_WINDOW_HOURS = 24;
export const PAYMENT_DEADLINE_HOURS = 48;

export type PostFormat = "story" | "feed" | "reel" | "tiktok" | "youtube" | "other";

export function liveWindowHoursFor(formats: readonly PostFormat[]): number {
  if (formats.includes("feed")) return LIVE_WINDOW_HOURS.feed;
  return formats.includes("story") ? LIVE_WINDOW_HOURS.story : LIVE_WINDOW_HOURS.other;
}

export function addHours(date: Date, hours: number): Date {
  return new Date(date.getTime() + hours * 3_600_000);
}

export function isAutoReleaseDue(status: string, autoReleaseAt: Date | null, now: Date): boolean {
  return status === "DELIVERED_LIVE_WINDOW" && autoReleaseAt !== null && now >= autoReleaseAt;
}

export function msRemaining(until: Date, now: Date): number {
  return Math.max(0, until.getTime() - now.getTime());
}
