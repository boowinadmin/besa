import { admin } from "./admin";
import { core } from "./core";
import { deals } from "./deals";
import { market } from "./market";

export const en = { ...core, ...market, ...deals, ...admin };

/** Every locale must match this shape exactly (enforced by `satisfies` + a parity test). */
export type Dictionary = typeof en;
