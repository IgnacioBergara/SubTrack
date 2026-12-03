import { describe, expect, it } from "vitest";
import {
  DEFAULT_ALERT_DAYS_BEFORE,
  isRenewalAlertDue,
  MAX_ALERT_DAYS_BEFORE,
  MIN_ALERT_DAYS_BEFORE,
  validateAlertDaysBefore,
} from "./renewal-alert";

const TODAY = "2026-12-03";

describe("isRenewalAlertDue (RN-09)", () => {
  it("defaults to 3 days before the renewal", () => {
    expect(DEFAULT_ALERT_DAYS_BEFORE).toBe(3);
  });

  it.each([
    ["the day before", "2026-12-04"],
    ["2 days before", "2026-12-05"],
    ["exactly N days before", "2026-12-06"],
  ])("is due %s the renewal", (_case, nextRenewal) => {
    expect(isRenewalAlertDue(nextRenewal, TODAY, 3)).toBe(true);
  });

  it("is not due while more than N days are left", () => {
    expect(isRenewalAlertDue("2026-12-07", TODAY, 3)).toBe(false);
  });

  it("uses the user's own N", () => {
    expect(isRenewalAlertDue("2026-12-10", TODAY, 7)).toBe(true);
    expect(isRenewalAlertDue("2026-12-05", TODAY, 1)).toBe(false);
  });

  it("works across months and years", () => {
    expect(isRenewalAlertDue("2027-01-01", "2026-12-30", 3)).toBe(true);
  });

  it("is never due without a next renewal: paused or cancelled (RN-06)", () => {
    expect(isRenewalAlertDue(null, TODAY, 30)).toBe(false);
  });
});

describe("validateAlertDaysBefore (RN-09)", () => {
  it("accepts from 1 to 30 days", () => {
    expect(MIN_ALERT_DAYS_BEFORE).toBe(1);
    expect(MAX_ALERT_DAYS_BEFORE).toBe(30);
  });

  it.each([1, 3, 30])("accepts %i", (days) => {
    expect(validateAlertDaysBefore(days)).toEqual({ ok: true, days });
  });

  it.each([
    ["zero", 0],
    ["a negative number", -3],
    ["more than 30", 31],
    ["a fraction", 2.5],
    ["NaN", Number.NaN],
    ["Infinity", Number.POSITIVE_INFINITY],
  ])("rejects %s", (_case, days) => {
    expect(validateAlertDaysBefore(days)).toEqual({ ok: false, error: "ALERT_DAYS_INVALID" });
  });
});
