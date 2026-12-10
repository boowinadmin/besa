import type { Actor, DealStatus, MilestoneStatus } from "./statuses";
import { DISPUTABLE_MILESTONE } from "./statuses";

export interface Rule<S extends string> {
  from: S;
  to: S;
  actors: readonly Actor[];
}

/** Mirrored by `deal_transitions` in supabase/migrations (unit test enforces parity). */
export const DEAL_TRANSITIONS: readonly Rule<DealStatus>[] = [
  { from: "DRAFT", to: "AWAITING_FUNDING", actors: ["buyer", "provider"] },
  { from: "AWAITING_FUNDING", to: "FUNDED", actors: ["admin", "system"] },
  { from: "FUNDED", to: "IN_PROGRESS", actors: ["provider", "system"] },
  { from: "IN_PROGRESS", to: "RELEASED", actors: ["system"] },
  { from: "DRAFT", to: "CANCELLED", actors: ["buyer", "provider"] },
  { from: "AWAITING_FUNDING", to: "CANCELLED", actors: ["buyer", "provider", "system"] },
  { from: "FUNDED", to: "DISPUTED", actors: ["buyer", "provider"] },
  { from: "IN_PROGRESS", to: "DISPUTED", actors: ["buyer", "provider"] },
  { from: "DISPUTED", to: "IN_PROGRESS", actors: ["admin"] },
  { from: "DISPUTED", to: "RELEASED", actors: ["admin"] },
  { from: "DISPUTED", to: "REFUNDED", actors: ["admin"] },
  { from: "DISPUTED", to: "SPLIT_SETTLED", actors: ["admin"] },
];

/** Mirrored by `milestone_transitions` in supabase/migrations. */
export const MILESTONE_TRANSITIONS: readonly Rule<MilestoneStatus>[] = [
  { from: "PENDING", to: "IN_PROGRESS", actors: ["provider", "system"] },
  { from: "IN_PROGRESS", to: "DRAFT_SUBMITTED", actors: ["provider"] },
  { from: "DRAFT_SUBMITTED", to: "DRAFT_APPROVED", actors: ["buyer"] },
  { from: "DRAFT_SUBMITTED", to: "REVISION_REQUESTED", actors: ["buyer"] },
  { from: "REVISION_REQUESTED", to: "DRAFT_SUBMITTED", actors: ["provider"] },
  { from: "DRAFT_APPROVED", to: "DELIVERED_LIVE_WINDOW", actors: ["provider"] },
  { from: "DELIVERED_LIVE_WINDOW", to: "RELEASED", actors: ["buyer", "system"] },
  ...DISPUTABLE_MILESTONE.map((from) => ({ from, to: "DISPUTED" as const, actors: ["buyer", "provider"] as const })),
  { from: "DISPUTED", to: "RELEASED", actors: ["admin"] },
  { from: "DISPUTED", to: "REFUNDED", actors: ["admin"] },
  { from: "DISPUTED", to: "SPLIT_SETTLED", actors: ["admin"] },
  { from: "PENDING", to: "CANCELLED", actors: ["system"] },
  { from: "PENDING", to: "REFUNDED", actors: ["admin"] },
];
