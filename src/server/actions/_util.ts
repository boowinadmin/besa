import "server-only";

import type { z } from "zod";

import type { ActionState } from "../types";

/** FormData → plain object. Keys listed in `arrays` keep every value. */
export function formObject(fd: FormData, arrays: string[] = []): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of new Set(fd.keys())) {
    if (key.startsWith("$ACTION")) continue;
    const all = fd.getAll(key).filter((v) => typeof v === "string");
    out[key] = arrays.includes(key) ? all : all[0];
  }
  for (const key of arrays) out[key] ??= [];
  return out;
}

export function parse<T extends z.ZodTypeAny>(schema: T, fd: FormData, arrays: string[] = []):
  | { ok: true; data: z.infer<T> }
  | { ok: false; state: ActionState } {
  const r = schema.safeParse(formObject(fd, arrays));
  if (r.success) return { ok: true, data: r.data };
  const custom = r.error.issues.find((i) => i.message === "invalid_iban");
  return { ok: false, state: { ok: false, error: custom ? "invalid_iban" : "invalid" } };
}

export const fail = (error: string): ActionState => ({ ok: false, error });
export const done = (message = "saved"): ActionState => ({ ok: true, message });

/** Map Postgres errors raised by our constraints/RPCs to dictionary error keys. */
export function dbError(e: { code?: string; message?: string } | null | undefined): ActionState {
  const msg = e?.message ?? "";
  if (e?.code === "23505") return fail("duplicate");
  if (msg.includes("revision cap")) return fail("revision_cap");
  if (msg.includes("illegal") || msg.includes("may not move") || msg.includes("frozen")) return fail("illegal_transition");
  if (msg.includes("earlier milestones")) return fail("milestone_order");
  if (e?.code === "42501") return fail("unauthorized");
  console.error("[db]", e);
  return fail("server");
}
