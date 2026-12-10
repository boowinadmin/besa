import { describe, expect, it } from "vitest";

import { centsToDecimal, toCsv } from "./csv";

describe("csv export", () => {
  it("quotes, escapes and blocks formula injection", () => {
    expect(toCsv(["a", "b"], [["x,y", '=SUM(A1)'], [null, 5]])).toBe('a,b\r\n"x,y",\'=SUM(A1)\r\n,5\r\n');
  });
  it("renders cents exactly", () => {
    expect(centsToDecimal(2_400)).toBe("24.00");
    expect(centsToDecimal(7)).toBe("0.07");
  });
});
