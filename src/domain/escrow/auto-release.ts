import type { EscrowStatus } from "./states";

/** ASSUMPTION (pending product decision): 72-hour live window before auto-release. */
export const AUTO_RELEASE_WINDOW_HOURS = 72;

export function computeAutoReleaseAt(deliveredAt: Date, windowHours = AUTO_RELEASE_WINDOW_HOURS): Date {
  return new Date(deliveredAt.getTime() + windowHours * 60 * 60 * 1000);
}

/**
 * Auto-release only fires from DELIVERED_LIVE_WINDOW. A DISPUTED escrow has
 * left that state, which is what freezes auto-release.
 */
export function isAutoReleaseDue(status: EscrowStatus, autoReleaseAt: Date | null, now: Date): boolean {
  return status === "DELIVERED_LIVE_WINDOW" && autoReleaseAt !== null && now >= autoReleaseAt;
}
