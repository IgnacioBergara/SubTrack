import { describe, expect, it } from "vitest";
import { isIsoDate, toIsoDate } from "./calendar-date";

describe("isIsoDate", () => {
  it.each(["2026-11-28", "2026-01-01", "2026-12-31", "2024-02-29"])("accepts %s", (value) => {
    expect(isIsoDate(value)).toBe(true);
  });

  it.each([
    ["February 29 of a non-leap year", "2026-02-29"],
    ["a day that does not exist in the month", "2026-02-30"],
    ["the 31st of a 30-day month", "2026-11-31"],
    ["month 13", "2026-13-01"],
    ["month 0", "2026-00-10"],
    ["day 0", "2026-11-00"],
  ])("rejects %s", (_case, value) => {
    expect(isIsoDate(value)).toBe(false);
  });

  it.each([
    ["missing zero padding", "2026-1-5"],
    ["day-first format", "28/11/2026"],
    ["a date with time", "2026-11-28T00:00:00Z"],
    ["surrounding whitespace", " 2026-11-28"],
    ["an empty string", ""],
  ])("rejects %s", (_case, value) => {
    expect(isIsoDate(value)).toBe(false);
  });
});

describe("toIsoDate (RNF-08)", () => {
  it("returns the UTC calendar date of an instant", () => {
    expect(toIsoDate(new Date("2026-11-28T15:30:00.000Z"))).toBe("2026-11-28");
  });

  it("stays on the same day until the last UTC millisecond", () => {
    expect(toIsoDate(new Date("2026-11-28T23:59:59.999Z"))).toBe("2026-11-28");
    expect(toIsoDate(new Date("2026-11-29T00:00:00.000Z"))).toBe("2026-11-29");
  });

  it("pads month and day with zeros", () => {
    expect(toIsoDate(new Date("2026-01-05T12:00:00.000Z"))).toBe("2026-01-05");
  });
});
