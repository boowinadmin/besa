import type { Dictionary } from "../en";
import { admin } from "./admin";
import { core } from "./core";
import { deals } from "./deals";
import { market } from "./market";

export const sq: Dictionary = { ...core, ...market, ...deals, ...admin };
