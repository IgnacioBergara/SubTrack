import { beforeEach, describe, expect, it } from "vitest";
import type { SubscriptionStatus } from "@/domain/subscription";
import { makeChangeSubscriptionStatus } from "./change-subscription-status";
import type { NewSubscription } from "./ports/subscription-repository";
import { FixedClock } from "./testing/fixed-clock";
import { InMemorySubscriptionRepository } from "./testing/in-memory-subscription-repository";
import { InMemoryUserRepository } from "./testing/in-memory-user-repository";

const ANA = "user-ana";
const BEA = "user-bea";
const NOW = "2026-11-30T12:00:00.000Z";
const CREATED_AT = new Date("2026-01-15T10:30:00.000Z");

function netflix(status: SubscriptionStatus = "active"): NewSubscription {
  return {
    userId: ANA,
    name: "Netflix",
    amountCents: 1_099,
    currency: "USD",
    cycle: "monthly",
    startDate: "2026-01-15",
    status,
    statusChangedAt: CREATED_AT,
    categoryId: null,
  };
}

describe("changeSubscriptionStatus (RF-09)", () => {
  let subscriptions: InMemorySubscriptionRepository;
  let users: InMemoryUserRepository;
  let changeStatus: ReturnType<typeof makeChangeSubscriptionStatus>;

  beforeEach(() => {
    subscriptions = new InMemorySubscriptionRepository();
    users = new InMemoryUserRepository();
    changeStatus = makeChangeSubscriptionStatus({
      subscriptions,
      users,
      clock: new FixedClock(NOW),
    });
  });

  async function create(status?: SubscriptionStatus) {
    return (await subscriptions.create(netflix(status))).id;
  }

  describe("Free plan limit (RF-12)", () => {
    const LIMIT_REACHED = { ok: false, error: "FREE_PLAN_LIMIT_REACHED" };

    async function createActive(count: number) {
      for (let i = 0; i < count; i++) await create("active");
    }

    it("rejects resuming when 5 are already active and keeps it paused (RN-07)", async () => {
      await createActive(5);
      const id = await create("paused");

      expect(await changeStatus({ userId: ANA, id, action: "resume" })).toEqual(LIMIT_REACHED);
      expect(await subscriptions.findOwned(ANA, id)).toMatchObject({
        status: "paused",
        statusChangedAt: CREATED_AT,
      });
    });

    it("resumes while fewer than 5 are active", async () => {
      await createActive(4);
      const id = await create("paused");

      expect(await changeStatus({ userId: ANA, id, action: "resume" })).toMatchObject({
        ok: true,
      });
    });

    it.each(["pause", "cancel"])(
      "allows %s with more than 5 active, so the user can get back under the limit (RN-10)",
      async (action) => {
        await createActive(7);
        const id = await create("active");

        expect(await changeStatus({ userId: ANA, id, action })).toMatchObject({ ok: true });
      },
    );

    it("answers NOT_FOUND for another user's subscription, even at the limit (RN-08)", async () => {
      await createActive(5);
      const id = await create("paused");

      expect(await changeStatus({ userId: BEA, id, action: "resume" })).toEqual({
        ok: false,
        error: "NOT_FOUND",
      });
    });

    it("has no limit on Pro (RN-07)", async () => {
      users.setPlan(ANA, "pro");
      await createActive(5);
      const id = await create("paused");

      expect(await changeStatus({ userId: ANA, id, action: "resume" })).toMatchObject({
        ok: true,
      });
    });
  });

  describe("allowed changes", () => {
    it("pauses an active subscription: no renewal and no cost while paused (RN-06)", async () => {
      const id = await create();

      expect(await changeStatus({ userId: ANA, id, action: "pause" })).toEqual({
        ok: true,
        subscription: {
          id,
          name: "Netflix",
          amountCents: 1_099,
          currency: "USD",
          cycle: "monthly",
          startDate: "2026-01-15",
          status: "paused",
          statusChangedAt: NOW,
          categoryId: null,
          nextRenewal: null,
          monthlyCostCents: 0,
        },
      });
    });

    it("records the new status with the instant from the clock", async () => {
      const id = await create();

      await changeStatus({ userId: ANA, id, action: "cancel" });

      expect(await subscriptions.findOwned(ANA, id)).toEqual({
        id,
        ...netflix(),
        status: "cancelled",
        statusChangedAt: new Date(NOW),
      });
    });

    it("resumes a paused subscription with its renewal counted from the start date", async () => {
      const id = await create("paused");

      const result = await changeStatus({ userId: ANA, id, action: "resume" });

      expect(result.ok && result.subscription).toMatchObject({
        status: "active",
        nextRenewal: "2026-12-15",
        monthlyCostCents: 1_099,
      });
    });
  });

  describe("rejected changes", () => {
    it("rejects a transition that is not allowed and keeps the subscription as it was", async () => {
      const id = await create("cancelled");

      expect(await changeStatus({ userId: ANA, id, action: "resume" })).toEqual({
        ok: false,
        error: "INVALID_TRANSITION",
      });
      expect(await subscriptions.findOwned(ANA, id)).toMatchObject({
        status: "cancelled",
        statusChangedAt: CREATED_AT,
      });
    });

    it("rejects an unknown action", async () => {
      const id = await create();

      expect(await changeStatus({ userId: ANA, id, action: "delete" })).toEqual({
        ok: false,
        error: "ACTION_INVALID",
      });
    });
  });

  describe("not the owner (RN-08)", () => {
    it("treats another user's subscription as not found and keeps it as it was", async () => {
      const id = await create();

      expect(await changeStatus({ userId: BEA, id, action: "pause" })).toEqual({
        ok: false,
        error: "NOT_FOUND",
      });
      expect(await subscriptions.findOwned(ANA, id)).toMatchObject({ status: "active" });
    });

    it("answers NOT_FOUND to another user even when the transition would be invalid", async () => {
      const id = await create("cancelled");

      expect(await changeStatus({ userId: BEA, id, action: "resume" })).toEqual({
        ok: false,
        error: "NOT_FOUND",
      });
    });

    it("returns NOT_FOUND for an id that does not exist", async () => {
      expect(await changeStatus({ userId: ANA, id: "sub-404", action: "pause" })).toEqual({
        ok: false,
        error: "NOT_FOUND",
      });
    });

    it("returns NOT_FOUND when the subscription is deleted between the read and the write", async () => {
      const id = await create();
      subscriptions.updateStatusOwned = async () => null;

      expect(await changeStatus({ userId: ANA, id, action: "pause" })).toEqual({
        ok: false,
        error: "NOT_FOUND",
      });
    });
  });
});
