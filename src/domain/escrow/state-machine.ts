import { type EscrowActor, type EscrowStatus, isTerminal } from "./states";
import { TRANSITIONS, type TransitionRule } from "./transitions";

export type TransitionErrorCode = "TERMINAL_STATE" | "ILLEGAL_TRANSITION" | "ACTOR_NOT_ALLOWED";

export class EscrowTransitionError extends Error {
  override name = "EscrowTransitionError";
  constructor(
    public readonly code: TransitionErrorCode,
    public readonly from: EscrowStatus,
    public readonly to: EscrowStatus,
    public readonly actor: EscrowActor
  ) {
    super(`${code}: ${actor} cannot move escrow ${from} → ${to}`);
  }
}

function findRule(from: EscrowStatus, to: EscrowStatus): TransitionRule | undefined {
  return TRANSITIONS.find((r) => r.from === from && r.to === to);
}

export type TransitionCheck =
  | { ok: true; rule: TransitionRule }
  | { ok: false; code: TransitionErrorCode };

export function checkTransition(from: EscrowStatus, to: EscrowStatus, actor: EscrowActor): TransitionCheck {
  if (isTerminal(from)) return { ok: false, code: "TERMINAL_STATE" };
  const rule = findRule(from, to);
  if (!rule) return { ok: false, code: "ILLEGAL_TRANSITION" };
  if (!rule.actors.includes(actor)) return { ok: false, code: "ACTOR_NOT_ALLOWED" };
  return { ok: true, rule };
}

export function canTransition(from: EscrowStatus, to: EscrowStatus, actor: EscrowActor): boolean {
  return checkTransition(from, to, actor).ok;
}

/** Throws EscrowTransitionError unless the move is explicitly allowed. */
export function assertTransition(from: EscrowStatus, to: EscrowStatus, actor: EscrowActor): TransitionRule {
  const result = checkTransition(from, to, actor);
  if (!result.ok) throw new EscrowTransitionError(result.code, from, to, actor);
  return result.rule;
}

/** Next states the given actor may move to from `from` (for building UI actions). */
export function availableTransitions(from: EscrowStatus, actor: EscrowActor): EscrowStatus[] {
  if (isTerminal(from)) return [];
  return TRANSITIONS.filter((r) => r.from === from && r.actors.includes(actor)).map((r) => r.to);
}
