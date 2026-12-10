import { TERMINAL_DEAL, TERMINAL_MILESTONE, type Actor, type DealStatus, type MilestoneStatus } from "./statuses";
import { DEAL_TRANSITIONS, MILESTONE_TRANSITIONS, type Rule } from "./transitions";

export type TransitionErrorCode = "TERMINAL_STATE" | "ILLEGAL_TRANSITION" | "ACTOR_NOT_ALLOWED";

export class TransitionError extends Error {
  override name = "TransitionError";
  constructor(
    public readonly code: TransitionErrorCode,
    public readonly from: string,
    public readonly to: string,
    public readonly actor: Actor
  ) {
    super(`${code}: ${actor} cannot move ${from} → ${to}`);
  }
}

type Check = { ok: true } | { ok: false; code: TransitionErrorCode };

function check<S extends string>(rules: readonly Rule<S>[], terminal: readonly S[], from: S, to: S, actor: Actor): Check {
  if (terminal.includes(from)) return { ok: false, code: "TERMINAL_STATE" };
  const rule = rules.find((r) => r.from === from && r.to === to);
  if (!rule) return { ok: false, code: "ILLEGAL_TRANSITION" };
  if (!rule.actors.includes(actor)) return { ok: false, code: "ACTOR_NOT_ALLOWED" };
  return { ok: true };
}

export function checkDealTransition(from: DealStatus, to: DealStatus, actor: Actor): Check {
  return check(DEAL_TRANSITIONS, TERMINAL_DEAL, from, to, actor);
}

export function checkMilestoneTransition(from: MilestoneStatus, to: MilestoneStatus, actor: Actor): Check {
  return check(MILESTONE_TRANSITIONS, TERMINAL_MILESTONE, from, to, actor);
}

export function assertDealTransition(from: DealStatus, to: DealStatus, actor: Actor): void {
  const r = checkDealTransition(from, to, actor);
  if (!r.ok) throw new TransitionError(r.code, from, to, actor);
}

export function assertMilestoneTransition(from: MilestoneStatus, to: MilestoneStatus, actor: Actor): void {
  const r = checkMilestoneTransition(from, to, actor);
  if (!r.ok) throw new TransitionError(r.code, from, to, actor);
}

export function milestoneActions(from: MilestoneStatus, actor: Actor): MilestoneStatus[] {
  if (TERMINAL_MILESTONE.includes(from)) return [];
  return MILESTONE_TRANSITIONS.filter((r) => r.from === from && r.actors.includes(actor)).map((r) => r.to);
}

/** Revision requests are allowed only while under the cap. */
export function canRequestRevision(revisionCount: number, revisionCap: number): boolean {
  return revisionCount < revisionCap;
}
