import { DISPUTABLE_STATUSES, type EscrowActor, type EscrowStatus } from "./states";

export interface TransitionRule {
  from: EscrowStatus;
  to: EscrowStatus;
  actors: readonly EscrowActor[];
}

const happyPath: TransitionRule[] = [
  { from: "DRAFT", to: "AWAITING_FUNDING", actors: ["buyer", "seller"] },
  // Funding is confirmed by the payment provider (or an admin matching a bank transfer).
  { from: "AWAITING_FUNDING", to: "FUNDED", actors: ["system", "admin"] },
  { from: "FUNDED", to: "IN_PROGRESS", actors: ["seller"] },
  { from: "IN_PROGRESS", to: "DRAFT_SUBMITTED", actors: ["seller"] },
  { from: "DRAFT_SUBMITTED", to: "DRAFT_APPROVED", actors: ["buyer"] },
  { from: "DRAFT_APPROVED", to: "DELIVERED_LIVE_WINDOW", actors: ["seller"] },
  // Buyer may release early; otherwise the auto-release job releases after the window.
  { from: "DELIVERED_LIVE_WINDOW", to: "RELEASED", actors: ["buyer", "system"] },
];

// ASSUMPTION: cancellation only before money is held. Funded deals exit via dispute → REFUNDED.
const cancellations: TransitionRule[] = [
  { from: "DRAFT", to: "CANCELLED", actors: ["buyer", "seller"] },
  { from: "AWAITING_FUNDING", to: "CANCELLED", actors: ["buyer", "seller", "system"] },
];

const disputes: TransitionRule[] = [
  ...DISPUTABLE_STATUSES.map((from) => ({ from, to: "DISPUTED" as const, actors: ["buyer", "seller"] as const })),
  { from: "DISPUTED", to: "RELEASED", actors: ["admin"] },
  { from: "DISPUTED", to: "REFUNDED", actors: ["admin"] },
  { from: "DISPUTED", to: "SPLIT_SETTLED", actors: ["admin"] },
];

/**
 * The complete, strict transition table. Anything not listed here is illegal.
 * Mirrored in SQL by `public.escrow_transition_allowed` (see migrations).
 */
export const TRANSITIONS: readonly TransitionRule[] = [...happyPath, ...cancellations, ...disputes];
