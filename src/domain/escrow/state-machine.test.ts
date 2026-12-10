import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { isAutoReleaseDue } from "./auto-release";
import { assertTransition, availableTransitions, checkTransition, EscrowTransitionError } from "./state-machine";
import { ESCROW_ACTORS, ESCROW_STATUSES, TERMINAL_STATUSES } from "./states";
import { TRANSITIONS } from "./transitions";

describe("escrow state machine", () => {
  it("allows the full happy path with the right actors", () => {
    const path = [
      ["DRAFT", "AWAITING_FUNDING", "buyer"],
      ["AWAITING_FUNDING", "FUNDED", "system"],
      ["FUNDED", "IN_PROGRESS", "seller"],
      ["IN_PROGRESS", "DRAFT_SUBMITTED", "seller"],
      ["DRAFT_SUBMITTED", "DRAFT_APPROVED", "buyer"],
      ["DRAFT_APPROVED", "DELIVERED_LIVE_WINDOW", "seller"],
      ["DELIVERED_LIVE_WINDOW", "RELEASED", "system"],
    ] as const;
    for (const [from, to, actor] of path) expect(() => assertTransition(from, to, actor)).not.toThrow();
  });

  it("rejects skipped steps and wrong actors", () => {
    expect(checkTransition("DRAFT", "FUNDED", "admin")).toEqual({ ok: false, code: "ILLEGAL_TRANSITION" });
    expect(checkTransition("AWAITING_FUNDING", "FUNDED", "buyer")).toEqual({ ok: false, code: "ACTOR_NOT_ALLOWED" });
    expect(() => assertTransition("FUNDED", "RELEASED", "buyer")).toThrow(EscrowTransitionError);
  });

  it("never leaves a terminal state", () => {
    for (const from of TERMINAL_STATUSES)
      for (const to of ESCROW_STATUSES)
        for (const actor of ESCROW_ACTORS) expect(checkTransition(from, to, actor).ok).toBe(false);
  });

  it("only admins resolve disputes, and disputes freeze auto-release", () => {
    expect(availableTransitions("DISPUTED", "admin").sort()).toEqual(["REFUNDED", "RELEASED", "SPLIT_SETTLED"]);
    expect(availableTransitions("DISPUTED", "system")).toEqual([]);
    const past = new Date("2026-01-01T00:00:00Z");
    expect(isAutoReleaseDue("DISPUTED", past, new Date())).toBe(false);
    expect(isAutoReleaseDue("DELIVERED_LIVE_WINDOW", past, new Date())).toBe(true);
  });

  it("matches the SQL transition table in the migrations exactly", () => {
    const dir = join(process.cwd(), "supabase/migrations");
    const sql = readdirSync(dir).map((f) => readFileSync(join(dir, f), "utf8")).join("\n");
    const rows = [...sql.matchAll(/\('([A-Z_]+)', '([A-Z_]+)', '\{([a-z,]+)\}'\)/g)].map(
      ([, from, to, actors]) => `${from}->${to}:${actors?.split(",").sort().join(",")}`
    );
    const ts = TRANSITIONS.map((r) => `${r.from}->${r.to}:${[...r.actors].sort().join(",")}`);
    expect(rows.sort()).toEqual(ts.sort());
  });
});
