import { beforeEach, describe, expect, it } from "vitest";
import { CategoryNotFoundError, type NewSubscription } from "./ports/subscription-repository";
import { FixedClock } from "./testing/fixed-clock";
import { InMemoryCategoryRepository } from "./testing/in-memory-category-repository";
import { InMemorySubscriptionRepository } from "./testing/in-memory-subscription-repository";
import { InMemoryUserRepository } from "./testing/in-memory-user-repository";
import { makeUpdateSubscription } from "./update-subscription";

const ANA = "user-ana";
const BEA = "user-bea";
const NOT_FOUND = { ok: false, error: "NOT_FOUND" };

const netflix: NewSubscription = {
  userId: ANA,
  name: "Netflix",
  amountCents: 1_099,
  currency: "USD",
  cycle: "monthly",
  startDate: "2026-01-15",
  status: "active",
  statusChangedAt: new Date("2026-01-15T10:30:00.000Z"),
  categoryId: null,
};

describe("updateSubscription (RF-08)", () => {
  let subscriptions: InMemorySubscriptionRepository;
  let categories: InMemoryCategoryRepository;
  let users: InMemoryUserRepository;
  let updateSubscription: ReturnType<typeof makeUpdateSubscription>;
  let netflixId: string;

  beforeEach(async () => {
    subscriptions = new InMemorySubscriptionRepository();
    categories = new InMemoryCategoryRepository();
    users = new InMemoryUserRepository();
    updateSubscription = makeUpdateSubscription({
      subscriptions,
      categories,
      users,
      clock: new FixedClock("2026-11-30T12:00:00.000Z"),
    });
    netflixId = (await subscriptions.create(netflix)).id;
  });

  describe("Free plan read-only mode (RF-12, RN-10)", () => {
    const READ_ONLY = { ok: false, error: "FREE_PLAN_READ_ONLY" };

    /** Suma `count` suscripciones a las de Ana (Netflix ya es una activa). */
    async function seed(count: number, overrides: Partial<NewSubscription> = {}) {
      for (let i = 1; i <= count; i++) {
        await subscriptions.create({ ...netflix, name: `Seeded ${i}`, ...overrides });
      }
    }

    function rename(userId = ANA, name = "Netflix Premium") {
      return updateSubscription({ userId, id: netflixId, changes: { name } });
    }

    it("rejects edits while more than 5 subscriptions are active and changes nothing", async () => {
      await seed(5);

      expect(await rename()).toEqual(READ_ONLY);
      expect(await subscriptions.findOwned(ANA, netflixId)).toMatchObject({ name: "Netflix" });
    });

    it("reports read-only mode before validating the changes", async () => {
      await seed(5);

      expect(await rename(ANA, "")).toEqual(READ_ONLY);
    });

    it("allows edits again once the user is back at 5 active", async () => {
      await seed(4);

      expect((await rename()).ok).toBe(true);
    });

    it("does not count paused or cancelled subscriptions (RN-06)", async () => {
      await seed(3, { status: "paused" });
      await seed(3, { status: "cancelled" });

      expect((await rename()).ok).toBe(true);
    });

    it("answers NOT_FOUND for another user's subscription, even in read-only mode (RN-08)", async () => {
      await seed(6, { userId: BEA });

      expect(await rename(BEA)).toEqual(NOT_FOUND);
    });

    it("never applies on Pro (RN-07)", async () => {
      users.setPlan(ANA, "pro");
      await seed(7);

      expect((await rename()).ok).toBe(true);
    });
  });

  describe("category (RF-10)", () => {
    let streamingId: string;

    beforeEach(async () => {
      // Asignar categorías es del plan Pro (RF-12).
      users.setPlan(ANA, "pro");
      streamingId = (await categories.create({ userId: ANA, name: "Streaming", nameKey: "s" })).id;
    });

    it("assigns one of the user's categories", async () => {
      const result = await updateSubscription({
        userId: ANA,
        id: netflixId,
        changes: { categoryId: streamingId },
      });

      expect(result.ok && result.subscription.categoryId).toBe(streamingId);
      expect(await subscriptions.findOwned(ANA, netflixId)).toMatchObject({
        categoryId: streamingId,
      });
    });

    it("removes the category with null", async () => {
      await subscriptions.updateOwned(ANA, netflixId, { ...netflix, categoryId: streamingId });

      await updateSubscription({ userId: ANA, id: netflixId, changes: { categoryId: null } });

      expect(await subscriptions.findOwned(ANA, netflixId)).toMatchObject({ categoryId: null });
    });

    it("keeps the category when the change does not mention it", async () => {
      await subscriptions.updateOwned(ANA, netflixId, { ...netflix, categoryId: streamingId });

      await updateSubscription({ userId: ANA, id: netflixId, changes: { name: "Renamed" } });

      expect(await subscriptions.findOwned(ANA, netflixId)).toMatchObject({
        name: "Renamed",
        categoryId: streamingId,
      });
    });

    it("rejects another user's category and leaves the subscription unchanged (RN-08)", async () => {
      const beaCategory = await categories.create({ userId: BEA, name: "Gym", nameKey: "gym" });

      const result = await updateSubscription({
        userId: ANA,
        id: netflixId,
        changes: { categoryId: beaCategory.id, name: "" },
      });

      expect(result).toEqual({
        ok: false,
        error: "VALIDATION_FAILED",
        errors: ["NAME_REQUIRED", "CATEGORY_NOT_FOUND"],
      });
      expect(subscriptions.all()).toEqual([{ id: netflixId, ...netflix }]);
    });

    it("answers CATEGORY_NOT_FOUND when the category is deleted before the write", async () => {
      subscriptions.updateOwned = async () => {
        throw new CategoryNotFoundError(streamingId);
      };

      expect(
        await updateSubscription({
          userId: ANA,
          id: netflixId,
          changes: { categoryId: streamingId },
        }),
      ).toEqual({ ok: false, error: "VALIDATION_FAILED", errors: ["CATEGORY_NOT_FOUND"] });
    });

    it("lets any other storage error propagate", async () => {
      subscriptions.updateOwned = async () => {
        throw new Error("database unavailable");
      };

      await expect(
        updateSubscription({ userId: ANA, id: netflixId, changes: { name: "Renamed" } }),
      ).rejects.toThrow("database unavailable");
    });
  });

  describe("category on the Free plan (RF-12)", () => {
    const REQUIRES_PRO = { ok: false, error: "CATEGORIES_REQUIRE_PRO" };
    let streamingId: string;
    let softwareId: string;

    beforeEach(async () => {
      streamingId = (await categories.create({ userId: ANA, name: "Streaming", nameKey: "s" })).id;
      softwareId = (await categories.create({ userId: ANA, name: "Software", nameKey: "sw" })).id;
    });

    it("rejects assigning a category and leaves the subscription unchanged", async () => {
      expect(
        await updateSubscription({
          userId: ANA,
          id: netflixId,
          changes: { categoryId: streamingId },
        }),
      ).toEqual(REQUIRES_PRO);
      expect(subscriptions.all()).toEqual([{ id: netflixId, ...netflix }]);
    });

    it("rejects moving the subscription to another category", async () => {
      await subscriptions.updateOwned(ANA, netflixId, { ...netflix, categoryId: streamingId });

      expect(
        await updateSubscription({
          userId: ANA,
          id: netflixId,
          changes: { categoryId: softwareId },
        }),
      ).toEqual(REQUIRES_PRO);
    });

    it("reports the plan before validating the changes", async () => {
      expect(
        await updateSubscription({
          userId: ANA,
          id: netflixId,
          changes: { categoryId: "cat-404", name: "" },
        }),
      ).toEqual(REQUIRES_PRO);
    });

    it("answers NOT_FOUND for another user's subscription first (RN-08)", async () => {
      expect(
        await updateSubscription({
          userId: BEA,
          id: netflixId,
          changes: { categoryId: streamingId },
        }),
      ).toEqual(NOT_FOUND);
    });

    describe("after a downgrade", () => {
      beforeEach(async () => {
        await subscriptions.updateOwned(ANA, netflixId, { ...netflix, categoryId: streamingId });
      });

      it("still removes the category with null", async () => {
        const result = await updateSubscription({
          userId: ANA,
          id: netflixId,
          changes: { categoryId: null },
        });

        expect(result.ok).toBe(true);
        expect(await subscriptions.findOwned(ANA, netflixId)).toMatchObject({ categoryId: null });
      });

      it("still edits other fields and keeps the category", async () => {
        const result = await updateSubscription({
          userId: ANA,
          id: netflixId,
          changes: { name: "Renamed", categoryId: streamingId },
        });

        expect(result.ok).toBe(true);
        expect(await subscriptions.findOwned(ANA, netflixId)).toMatchObject({
          name: "Renamed",
          categoryId: streamingId,
        });
      });
    });
  });

  describe("owner", () => {
    it("returns the updated view with next renewal and monthly cost recalculated", async () => {
      const result = await updateSubscription({
        userId: ANA,
        id: netflixId,
        changes: { name: "Netflix Premium", amountCents: 24_000, cycle: "yearly" },
      });

      expect(result).toEqual({
        ok: true,
        subscription: {
          id: netflixId,
          name: "Netflix Premium",
          amountCents: 24_000,
          currency: "USD",
          cycle: "yearly",
          startDate: "2026-01-15",
          status: "active",
          statusChangedAt: "2026-01-15T10:30:00.000Z",
          categoryId: null,
          nextRenewal: "2027-01-15",
          monthlyCostCents: 2_000,
        },
      });
    });

    it("persists only the changed fields and keeps the rest", async () => {
      await updateSubscription({ userId: ANA, id: netflixId, changes: { amountCents: 1_499 } });

      expect(subscriptions.all()).toEqual([{ id: netflixId, ...netflix, amountCents: 1_499 }]);
    });

    it("stores the normalized name and currency", async () => {
      await updateSubscription({
        userId: ANA,
        id: netflixId,
        changes: { name: "  Netflix 4K ", currency: "uyu" },
      });

      expect(subscriptions.all()[0]).toMatchObject({ name: "Netflix 4K", currency: "UYU" });
    });

    it("keeps the status and the owner", async () => {
      const paused = await subscriptions.create({ ...netflix, status: "paused" });

      await updateSubscription({ userId: ANA, id: paused.id, changes: { name: "Renamed" } });

      expect(await subscriptions.findOwned(ANA, paused.id)).toMatchObject({
        userId: ANA,
        status: "paused",
        name: "Renamed",
      });
    });
  });

  describe("invalid changes (RN-05)", () => {
    it("returns every validation error of the resulting subscription", async () => {
      const result = await updateSubscription({
        userId: ANA,
        id: netflixId,
        changes: { name: " ", amountCents: -1, startDate: "2026-02-30" },
      });

      expect(result).toEqual({
        ok: false,
        error: "VALIDATION_FAILED",
        errors: ["NAME_REQUIRED", "AMOUNT_NOT_POSITIVE", "START_DATE_INVALID"],
      });
    });

    it("leaves the subscription unchanged", async () => {
      await updateSubscription({ userId: ANA, id: netflixId, changes: { cycle: "daily" } });

      expect(subscriptions.all()).toEqual([{ id: netflixId, ...netflix }]);
    });
  });

  describe("not the owner (RN-08)", () => {
    it("treats another user's subscription as not found and leaves it unchanged", async () => {
      const result = await updateSubscription({
        userId: BEA,
        id: netflixId,
        changes: { name: "Hijacked" },
      });

      expect(result).toEqual(NOT_FOUND);
      expect(subscriptions.all()).toEqual([{ id: netflixId, ...netflix }]);
    });

    it("answers NOT_FOUND before validating, so it reveals nothing about the subscription", async () => {
      const result = await updateSubscription({
        userId: BEA,
        id: netflixId,
        changes: { amountCents: 0 },
      });

      expect(result).toEqual(NOT_FOUND);
    });

    it("returns NOT_FOUND when the subscription is deleted between the read and the write", async () => {
      // Simula la carrera: la lectura la encuentra, pero ya no está al escribir.
      subscriptions.updateOwned = async () => null;

      const result = await updateSubscription({
        userId: ANA,
        id: netflixId,
        changes: { name: "Too late" },
      });

      expect(result).toEqual(NOT_FOUND);
    });

    it("returns NOT_FOUND for an id that does not exist", async () => {
      const result = await updateSubscription({
        userId: ANA,
        id: "sub-404",
        changes: { name: "Ghost" },
      });

      expect(result).toEqual(NOT_FOUND);
    });
  });
});
