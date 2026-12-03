import { describe, expect, it } from "vitest";
import { checkCategoryAccess, checkPlanLimit, FREE_PLAN_ACTIVE_LIMIT } from "./plan-limit";

const ALLOWED = { ok: true };

describe("checkPlanLimit (RF-12)", () => {
  it("sets the Free limit at 5 active subscriptions (RN-07)", () => {
    expect(FREE_PLAN_ACTIVE_LIMIT).toBe(5);
  });

  describe("activating a subscription (create or resume) on Free (RN-07)", () => {
    it.each([0, 1, 4])("allows it with %i active subscriptions", (activeCount) => {
      expect(checkPlanLimit("free", activeCount, "activate")).toEqual(ALLOWED);
    });

    it("rejects the sixth active subscription", () => {
      expect(checkPlanLimit("free", 5, "activate")).toEqual({
        ok: false,
        error: "FREE_PLAN_LIMIT_REACHED",
      });
    });

    it("rejects it when a downgrade left more than 5 active (RN-10)", () => {
      expect(checkPlanLimit("free", 8, "activate")).toEqual({
        ok: false,
        error: "FREE_PLAN_LIMIT_REACHED",
      });
    });
  });

  describe("editing a subscription on Free (RN-10)", () => {
    it.each([0, 4, 5])("allows it with %i active subscriptions", (activeCount) => {
      expect(checkPlanLimit("free", activeCount, "edit")).toEqual(ALLOWED);
    });

    it("keeps the subscriptions read-only while more than 5 are active", () => {
      expect(checkPlanLimit("free", 6, "edit")).toEqual({
        ok: false,
        error: "FREE_PLAN_READ_ONLY",
      });
    });

    it("lifts the read-only mode once the user is back at the limit", () => {
      expect(checkPlanLimit("free", 8, "edit")).toMatchObject({ ok: false });
      expect(checkPlanLimit("free", 5, "edit")).toEqual(ALLOWED);
    });
  });

  describe("on Pro (RN-07)", () => {
    it.each([
      [0, "activate"],
      [5, "activate"],
      [500, "activate"],
      [500, "edit"],
    ] as const)("allows it with %i active subscriptions (%s)", (activeCount, action) => {
      expect(checkPlanLimit("pro", activeCount, action)).toEqual(ALLOWED);
    });
  });
});

describe("checkCategoryAccess (RF-12)", () => {
  it("keeps categories out of the Free plan", () => {
    expect(checkCategoryAccess("free")).toEqual({ ok: false, error: "CATEGORIES_REQUIRE_PRO" });
  });

  it("includes categories in the Pro plan", () => {
    expect(checkCategoryAccess("pro")).toEqual(ALLOWED);
  });
});
