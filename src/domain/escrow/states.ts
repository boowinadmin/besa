export const ESCROW_STATUSES = [
  "DRAFT",
  "AWAITING_FUNDING",
  "FUNDED",
  "IN_PROGRESS",
  "DRAFT_SUBMITTED",
  "DRAFT_APPROVED",
  "DELIVERED_LIVE_WINDOW",
  "RELEASED",
  "DISPUTED",
  "REFUNDED",
  "SPLIT_SETTLED",
  "CANCELLED",
] as const;
export type EscrowStatus = (typeof ESCROW_STATUSES)[number];

/** Who is attempting a transition. `system` = scheduled jobs / payment provider. */
export const ESCROW_ACTORS = ["buyer", "seller", "admin", "system"] as const;
export type EscrowActor = (typeof ESCROW_ACTORS)[number];

export const TERMINAL_STATUSES: readonly EscrowStatus[] = [
  "RELEASED",
  "REFUNDED",
  "SPLIT_SETTLED",
  "CANCELLED",
];

/** States in which money is held and either party may open a dispute. */
export const DISPUTABLE_STATUSES: readonly EscrowStatus[] = [
  "FUNDED",
  "IN_PROGRESS",
  "DRAFT_SUBMITTED",
  "DRAFT_APPROVED",
  "DELIVERED_LIVE_WINDOW",
];

export function isTerminal(status: EscrowStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}
