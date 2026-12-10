import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  ACTORS,
  canRequestRevision,
  checkDealTransition,
  checkMilestoneTransition,
  DEAL_STATUSES,
  DEAL_TRANSITIONS,
  isAutoReleaseDue,
  liveWindowHoursFor,
  MILESTONE_STATUSES,
  MILESTONE_TRANSITIONS,
  milestoneActions,
  TERMINAL_DEAL,
  TERMINAL_MILESTONE,
} from ".";

const sql = readdirSync(join(process.cwd(), "supabase/migrations"))
  .map((f) => readFileSync(join(process.cwd(), "supabase/migrations", f), "utf8"))
  .join("\n");

function sqlRows(table: string): string[] {
  const block = new RegExp(`insert into public\\.${table} \\(from_status, to_status, actors\\) values([\\s\\S]*?);`).exec(sql);
  return [...(block?.[1] ?? "").matchAll(/\('([A-Z_]+)', '([A-Z_]+)', '\{([a-z,]+)\}'\)/g)]
    .map(([, f, t, a]) => `${f}>${t}:${a?.split(",").sort().join(",")}`)
    .sort();
}
const tsRows = (rules: readonly { from: string; to: string; actors: readonly string[] }[]) =>
  rules.map((r) => `${r.from}>${r.to}:${[...r.actors].sort().join(",")}`).sort();

describe("deal state machine", () => {
  it("matches SQL deal_transitions and milestone_transitions exactly", () => {
    expect(sqlRows("deal_transitions")).toEqual(tsRows(DEAL_TRANSITIONS));
    expect(sqlRows("milestone_transitions")).toEqual(tsRows(MILESTONE_TRANSITIONS));
  });

  it("only admins or the system confirm funding", () => {
    expect(checkDealTransition("AWAITING_FUNDING", "FUNDED", "admin").ok).toBe(true);
    expect(checkDealTransition("AWAITING_FUNDING", "FUNDED", "buyer")).toEqual({ ok: false, code: "ACTOR_NOT_ALLOWED" });
    expect(checkDealTransition("DRAFT", "FUNDED", "admin")).toEqual({ ok: false, code: "ILLEGAL_TRANSITION" });
  });

  it("never leaves terminal states", () => {
    for (const from of TERMINAL_DEAL) for (const to of DEAL_STATUSES) for (const a of ACTORS)
      expect(checkDealTransition(from, to, a).ok).toBe(false);
    for (const from of TERMINAL_MILESTONE) for (const to of MILESTONE_STATUSES) for (const a of ACTORS)
      expect(checkMilestoneTransition(from, to, a).ok).toBe(false);
  });

  it("draft-first loop with revisions", () => {
    expect(milestoneActions("DRAFT_SUBMITTED", "buyer").sort()).toEqual(["DISPUTED", "DRAFT_APPROVED", "REVISION_REQUESTED"]);
    expect(milestoneActions("REVISION_REQUESTED", "provider").sort()).toEqual(["DISPUTED", "DRAFT_SUBMITTED"]);
    expect(canRequestRevision(0, 1)).toBe(true);
    expect(canRequestRevision(1, 1)).toBe(false);
  });

  it("disputes freeze auto-release; only admins resolve", () => {
    expect(milestoneActions("DISPUTED", "system")).toEqual([]);
    expect(milestoneActions("DISPUTED", "admin").sort()).toEqual(["REFUNDED", "RELEASED", "SPLIT_SETTLED"]);
    const past = new Date(Date.now() - 1000);
    expect(isAutoReleaseDue("DISPUTED", past, new Date())).toBe(false);
    expect(isAutoReleaseDue("DELIVERED_LIVE_WINDOW", past, new Date())).toBe(true);
  });

  it("live windows: 24h stories, 48h feed, 24h other", () => {
    expect(liveWindowHoursFor(["story"])).toBe(24);
    expect(liveWindowHoursFor(["feed", "story"])).toBe(48);
    expect(liveWindowHoursFor(["tiktok"])).toBe(24);
  });
});
