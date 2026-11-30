import { beforeEach, describe, expect, it } from "vitest";
import type { NewSubscription } from "./ports/subscription-repository";
import { FixedClock } from "./testing/fixed-clock";
import { InMemorySubscriptionRepository } from "./testing/in-memory-subscription-repository";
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
};

describe("updateSubscription (RF-08)", () => {
  let subscriptions: InMemorySubscriptionRepository;
  let updateSubscription: ReturnType<typeof makeUpdateSubscription>;
  let netflixId: string;

  beforeEach(async () => {
    subscriptions = new InMemorySubscriptionRepository();
    updateSubscription = makeUpdateSubscription({
      subscriptions,
      clock: new FixedClock("2026-11-30T12:00:00.000Z"),
    });
    netflixId = (await subscriptions.create(netflix)).id;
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
