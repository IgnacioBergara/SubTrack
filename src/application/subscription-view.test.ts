import { describe, expect, it } from "vitest";
import type { Subscription } from "@/domain/subscription";
import { toSubscriptionView } from "./subscription-view";

const TODAY = "2026-11-30";

const netflix: Subscription = {
  id: "sub-1",
  userId: "user-1",
  name: "Netflix",
  amountCents: 12_000,
  currency: "USD",
  cycle: "yearly",
  startDate: "2026-01-15",
  status: "active",
  statusChangedAt: new Date("2026-01-15T10:30:00.000Z"),
  categoryId: null,
};

describe("toSubscriptionView", () => {
  it("adds next renewal and monthly cost to an active subscription", () => {
    expect(toSubscriptionView(netflix, TODAY)).toEqual({
      id: "sub-1",
      name: "Netflix",
      amountCents: 12_000,
      currency: "USD",
      cycle: "yearly",
      startDate: "2026-01-15",
      status: "active",
      statusChangedAt: "2026-01-15T10:30:00.000Z",
      categoryId: null,
      nextRenewal: "2027-01-15",
      monthlyCostCents: 1_000,
    });
  });

  it("never includes the owner", () => {
    expect(toSubscriptionView(netflix, TODAY)).not.toHaveProperty("userId");
  });

  it("includes the category id (RF-10)", () => {
    expect(toSubscriptionView({ ...netflix, categoryId: "cat-7" }, TODAY)).toMatchObject({
      categoryId: "cat-7",
    });
  });

  it.each(["paused", "cancelled"] as const)(
    "gives a %s subscription no next renewal and a monthly cost of 0 (RN-06)",
    (status) => {
      expect(toSubscriptionView({ ...netflix, status }, TODAY)).toMatchObject({
        status,
        amountCents: 12_000,
        nextRenewal: null,
        monthlyCostCents: 0,
      });
    },
  );
});
