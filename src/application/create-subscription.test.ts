import { beforeEach, describe, expect, it } from "vitest";
import { type CreateSubscriptionInput, makeCreateSubscription } from "./create-subscription";
import { CategoryNotFoundError } from "./ports/subscription-repository";
import { FixedClock } from "./testing/fixed-clock";
import { InMemoryCategoryRepository } from "./testing/in-memory-category-repository";
import { InMemorySubscriptionRepository } from "./testing/in-memory-subscription-repository";

const netflix: CreateSubscriptionInput = {
  userId: "user-1",
  name: "Netflix",
  amountCents: 1_099,
  cycle: "monthly",
  startDate: "2026-01-15",
  currency: "USD",
};

describe("createSubscription", () => {
  let subscriptions: InMemorySubscriptionRepository;
  let categories: InMemoryCategoryRepository;

  function createWithClock(isoInstant: string) {
    return makeCreateSubscription({
      subscriptions,
      categories,
      clock: new FixedClock(isoInstant),
    });
  }

  let createSubscription: ReturnType<typeof makeCreateSubscription>;

  beforeEach(() => {
    subscriptions = new InMemorySubscriptionRepository();
    categories = new InMemoryCategoryRepository();
    createSubscription = createWithClock("2026-11-28T12:00:00.000Z");
  });

  describe("category (RF-10)", () => {
    let streamingId: string;

    beforeEach(async () => {
      streamingId = (
        await categories.create({ userId: "user-1", name: "Streaming", nameKey: "streaming" })
      ).id;
    });

    it("assigns one of the user's categories and returns it in the view", async () => {
      const result = await createSubscription({ ...netflix, categoryId: streamingId });

      expect(result.ok && result.subscription.categoryId).toBe(streamingId);
      expect(subscriptions.all()[0]).toMatchObject({ categoryId: streamingId });
    });

    it("leaves the subscription without a category when categoryId is null", async () => {
      await createSubscription({ ...netflix, categoryId: null });

      expect(subscriptions.all()[0]).toMatchObject({ categoryId: null });
    });

    it("rejects another user's category as not found and stores nothing (RN-08)", async () => {
      const result = await createSubscription({
        ...netflix,
        userId: "user-2",
        categoryId: streamingId,
      });

      expect(result).toEqual({ ok: false, errors: ["CATEGORY_NOT_FOUND"] });
      expect(subscriptions.all()).toEqual([]);
    });

    it("reports CATEGORY_NOT_FOUND together with the validation errors", async () => {
      const result = await createSubscription({ ...netflix, name: "", categoryId: "cat-404" });

      expect(result).toEqual({ ok: false, errors: ["NAME_REQUIRED", "CATEGORY_NOT_FOUND"] });
    });

    it("answers CATEGORY_NOT_FOUND when the category is deleted before the write", async () => {
      subscriptions.create = async () => {
        throw new CategoryNotFoundError(streamingId);
      };

      expect(await createSubscription({ ...netflix, categoryId: streamingId })).toEqual({
        ok: false,
        errors: ["CATEGORY_NOT_FOUND"],
      });
    });

    it("lets any other storage error propagate", async () => {
      subscriptions.create = async () => {
        throw new Error("database unavailable");
      };

      await expect(createSubscription(netflix)).rejects.toThrow("database unavailable");
    });
  });

  describe("valid subscription (RF-06)", () => {
    it("returns the created subscription with its next renewal and monthly cost", async () => {
      expect(await createSubscription(netflix)).toEqual({
        ok: true,
        subscription: {
          id: "sub-1",
          name: "Netflix",
          amountCents: 1_099,
          currency: "USD",
          cycle: "monthly",
          startDate: "2026-01-15",
          status: "active",
          statusChangedAt: "2026-11-28T12:00:00.000Z",
          categoryId: null,
          nextRenewal: "2026-12-15",
          monthlyCostCents: 1_099,
        },
      });
    });

    it("stores it linked to the authenticated user as active since the creation instant", async () => {
      await createSubscription(netflix);

      expect(subscriptions.all()).toEqual([
        {
          id: "sub-1",
          userId: "user-1",
          name: "Netflix",
          amountCents: 1_099,
          currency: "USD",
          cycle: "monthly",
          startDate: "2026-01-15",
          status: "active",
          statusChangedAt: new Date("2026-11-28T12:00:00.000Z"),
          categoryId: null,
        },
      ]);
    });

    it("stores the normalized name and currency", async () => {
      await createSubscription({ ...netflix, name: "  Netflix  ", currency: "usd" });

      expect(subscriptions.all()[0]).toMatchObject({ name: "Netflix", currency: "USD" });
    });

    it("never exposes the owner in the result", async () => {
      const result = await createSubscription(netflix);

      expect(result.ok && result.subscription).not.toHaveProperty("userId");
    });

    it("normalizes the monthly cost of other cycles (RN-04)", async () => {
      const result = await createSubscription({ ...netflix, amountCents: 12_000, cycle: "yearly" });

      expect(result.ok && result.subscription.monthlyCostCents).toBe(1_000);
    });
  });

  describe("next renewal from the injected clock (RN-02, RNF-08)", () => {
    it("is the renewal date itself while today is the day before", async () => {
      const result = await createWithClock("2026-12-14T23:59:59.999Z")(netflix);

      expect(result.ok && result.subscription.nextRenewal).toBe("2026-12-15");
    });

    it("moves to the following cycle once today is the renewal date (in UTC)", async () => {
      const result = await createWithClock("2026-12-15T00:00:00.000Z")(netflix);

      expect(result.ok && result.subscription.nextRenewal).toBe("2027-01-15");
    });

    it("is the start date when the subscription starts in the future", async () => {
      const result = await createSubscription({ ...netflix, startDate: "2027-03-01" });

      expect(result.ok && result.subscription.nextRenewal).toBe("2027-03-01");
    });
  });

  describe("invalid subscription (RN-05)", () => {
    it("returns every validation error", async () => {
      const result = await createSubscription({
        ...netflix,
        name: "",
        amountCents: 0,
        currency: "dollars",
      });

      expect(result).toEqual({
        ok: false,
        errors: ["NAME_REQUIRED", "AMOUNT_NOT_POSITIVE", "CURRENCY_INVALID"],
      });
    });

    it("stores nothing", async () => {
      await createSubscription({ ...netflix, cycle: "daily" });

      expect(subscriptions.all()).toEqual([]);
    });
  });
});
