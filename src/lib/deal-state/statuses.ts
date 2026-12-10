export const DEAL_STATUSES = [
  "DRAFT",
  "AWAITING_FUNDING",
  "FUNDED",
  "IN_PROGRESS",
  "RELEASED",
  "DISPUTED",
  "REFUNDED",
  "SPLIT_SETTLED",
  "CANCELLED",
] as const;
export type DealStatus = (typeof DEAL_STATUSES)[number];

export const MILESTONE_STATUSES = [
  "PENDING",
  "IN_PROGRESS",
  "DRAFT_SUBMITTED",
  "REVISION_REQUESTED",
  "DRAFT_APPROVED",
  "DELIVERED_LIVE_WINDOW",
  "RELEASED",
  "DISPUTED",
  "REFUNDED",
  "SPLIT_SETTLED",
  "CANCELLED",
] as const;
export type MilestoneStatus = (typeof MILESTONE_STATUSES)[number];

/** `system` = cron jobs and automatic roll-ups. */
export const ACTORS = ["buyer", "provider", "admin", "system"] as const;
export type Actor = (typeof ACTORS)[number];

export const TERMINAL_DEAL: readonly DealStatus[] = ["RELEASED", "REFUNDED", "SPLIT_SETTLED", "CANCELLED"];
export const TERMINAL_MILESTONE: readonly MilestoneStatus[] = ["RELEASED", "REFUNDED", "SPLIT_SETTLED", "CANCELLED"];

/** Milestone states where a party may open a dispute. */
export const DISPUTABLE_MILESTONE: readonly MilestoneStatus[] = [
  "IN_PROGRESS",
  "DRAFT_SUBMITTED",
  "REVISION_REQUESTED",
  "DRAFT_APPROVED",
  "DELIVERED_LIVE_WINDOW",
];
