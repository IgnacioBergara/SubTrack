import { describe, expect, it } from "vitest";
import {
  amountInputValue,
  cycleLabel,
  formatDate,
  formatMoney,
  statusLabel,
  toCents,
} from "./format";

describe("formatMoney", () => {
  it.each([
    [1099, "USD", "10,99 USD"],
    [12_000, "UYU", "120,00 UYU"],
    [5, "USD", "0,05 USD"],
    [123_405, "EUR", "1234,05 EUR"],
  ])("shows %i cents of %s as %s, like the renewal emails", (cents, currency, text) => {
    expect(formatMoney(cents, currency)).toBe(text);
  });
});

describe("formatDate", () => {
  it("shows an ISO calendar date as day/month/year", () => {
    expect(formatDate("2026-03-05")).toBe("05/03/2026");
  });
});

describe("cycleLabel", () => {
  it.each([
    ["weekly", "Semanal"],
    ["monthly", "Mensual"],
    ["quarterly", "Trimestral"],
    ["yearly", "Anual"],
  ] as const)("names the %s cycle in Spanish", (cycle, label) => {
    expect(cycleLabel(cycle)).toBe(label);
  });
});

describe("statusLabel", () => {
  it.each([
    ["active", "Activa"],
    ["paused", "Pausada"],
    ["cancelled", "Cancelada"],
  ] as const)("names the %s status in Spanish", (status, label) => {
    expect(statusLabel(status)).toBe(label);
  });
});

describe("amountInputValue (RF-08)", () => {
  it.each([
    [1099, "10,99"],
    [12_000, "120,00"],
    [5, "0,05"],
  ])("writes %i cents as %s for the edit form", (cents, text) => {
    expect(amountInputValue(cents)).toBe(text);
  });

  it.each([1, 99, 1099, 123_405])("is read back by toCents unchanged (%i)", (cents) => {
    expect(toCents(amountInputValue(cents))).toBe(cents);
  });
});

describe("toCents", () => {
  it.each([
    ["10,99", 1099],
    ["10.99", 1099],
    ["120", 12_000],
    ["5,5", 550],
    [" 7,25 ", 725],
    ["0", 0],
  ])("reads %s as %i cents", (text, cents) => {
    expect(toCents(text)).toBe(cents);
  });

  it.each(["", "abc", "10,999", "-3", "1.000,50", "10,", ",5"])(
    "does not guess an amount from %j",
    (text) => {
      expect(toCents(text)).toBeNull();
    },
  );
});
