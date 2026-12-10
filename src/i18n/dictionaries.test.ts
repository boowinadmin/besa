import { describe, expect, it } from "vitest";

import { en } from "./dictionaries/en";
import { sq } from "./dictionaries/sq";

const shape = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(shape) : v && typeof v === "object"
    ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)])) : typeof v;

describe("dictionaries", () => {
  it("sq and en have identical structure and no empty strings", () => {
    expect(shape(sq)).toEqual(shape(en));
    expect(JSON.stringify(sq)).not.toContain('""');
    expect(JSON.stringify(en)).not.toContain('""');
  });
});
