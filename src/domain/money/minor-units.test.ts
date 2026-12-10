import { describe, expect, it } from "vitest";

import { formatMoney } from "./format";
import { applyBasisPoints, MoneyError, minorToDecimalString, parseDecimalToMinor } from "./minor-units";

describe("minor units", () => {
  it("rejects floats", () => {
    expect(() => applyBasisPoints(10.5, 500)).toThrow(MoneyError);
  });

  it("applies basis points with half-up rounding", () => {
    expect(applyBasisPoints(10_000, 500)).toBe(500);
    expect(applyBasisPoints(1_010, 500)).toBe(51); // 50.5 -> 51
    expect(applyBasisPoints(1_009, 500)).toBe(50); // 50.45 -> 50
  });

  it("parses decimal strings without floats", () => {
    expect(parseDecimalToMinor("1500")).toBe(150_000);
    expect(parseDecimalToMinor("19,99")).toBe(1_999);
    expect(parseDecimalToMinor(" 0.1 ")).toBe(10);
    expect(() => parseDecimalToMinor("1.999")).toThrow(MoneyError);
    expect(() => parseDecimalToMinor("-5")).toThrow(MoneyError);
  });

  it("renders decimal strings", () => {
    expect(minorToDecimalString(10_500)).toBe("105.00");
    expect(minorToDecimalString(7)).toBe("0.07");
  });

  it("formats EUR and ALL for both locales", () => {
    expect(formatMoney(10_500, "EUR", "en")).toBe("€105.00");
    expect(formatMoney(1_500_000, "ALL", "en")).toMatch(/15,000/);
    expect(formatMoney(1_500_000, "ALL", "sq")).toMatch(/15\s?000/);
  });
});
