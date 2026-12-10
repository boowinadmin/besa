import { describe, expect, it } from "vitest";

import { en } from "./dictionaries/en";
import { sq } from "./dictionaries/sq";

function shape(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(shape);
  if (value && typeof value === "object")
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shape(v)]));
  return typeof value;
}

describe("dictionaries", () => {
  it("sq and en have identical structure and no empty strings", () => {
    expect(shape(sq)).toEqual(shape(en));
    const strings = JSON.stringify(sq).match(/""/g);
    expect(strings).toBeNull();
  });
});
