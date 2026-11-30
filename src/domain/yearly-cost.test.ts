import { describe, expect, it } from "vitest";
import { yearlyEquivalentCents } from "./monthly-cost";

describe("yearlyEquivalentCents (RF-11)", () => {
  it.each([
    ["weekly", 1_000, 52_000],
    ["monthly", 1_099, 13_188],
    ["quarterly", 3_000, 12_000],
    ["yearly", 12_000, 12_000],
  ] as const)("multiplies a %s amount to a full year", (cycle, amountCents, expected) => {
    expect(yearlyEquivalentCents(amountCents, cycle)).toBe(expected);
  });

  it("stays exact where the monthly equivalent has to round", () => {
    // 1 000 por semana son 4 333,33 por mes (se redondea), pero 52 000 por año exactos.
    expect(yearlyEquivalentCents(1_000, "weekly")).toBe(52_000);
  });
});
