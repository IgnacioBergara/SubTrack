import { beforeEach, describe, expect, it } from "vitest";
import type { NewSubscription } from "./ports/subscription-repository";
import { makeListSubscriptions } from "./list-subscriptions";
import { FixedClock } from "./testing/fixed-clock";
import { InMemorySubscriptionRepository } from "./testing/in-memory-subscription-repository";

const ANA = "user-ana";
const BEA = "user-bea";

function subscription(overrides: Partial<NewSubscription>): NewSubscription {
  return {
    userId: ANA,
    name: "Netflix",
    amountCents: 1_099,
    currency: "USD",
    cycle: "monthly",
    startDate: "2026-01-15",
    status: "active",
    statusChangedAt: new Date("2026-01-15T10:30:00.000Z"),
    categoryId: null,
    ...overrides,
  };
}

describe("listSubscriptions (RF-07)", () => {
  let subscriptions: InMemorySubscriptionRepository;
  let listSubscriptions: ReturnType<typeof makeListSubscriptions>;

  beforeEach(() => {
    subscriptions = new InMemorySubscriptionRepository();
    listSubscriptions = makeListSubscriptions({
      subscriptions,
      clock: new FixedClock("2026-11-30T12:00:00.000Z"),
    });
  });

  async function namesFor(input: Parameters<typeof listSubscriptions>[0]) {
    const result = await listSubscriptions(input);
    return result.ok ? result.subscriptions.map((s) => s.name) : result;
  }

  it("returns an empty list when the user has no subscriptions", async () => {
    expect(await listSubscriptions({ userId: ANA })).toEqual({ ok: true, subscriptions: [] });
  });

  it("returns only the subscriptions of the user (RN-08)", async () => {
    await subscriptions.create(subscription({ name: "Netflix" }));
    await subscriptions.create(subscription({ userId: BEA, name: "Bea's gym" }));

    expect(await namesFor({ userId: ANA })).toEqual(["Netflix"]);
  });

  it("returns each subscription as a view with next renewal and monthly cost, without owner", async () => {
    await subscriptions.create(subscription({ amountCents: 12_000, cycle: "yearly" }));

    expect(await listSubscriptions({ userId: ANA })).toEqual({
      ok: true,
      subscriptions: [
        {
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
        },
      ],
    });
  });

  describe("order", () => {
    it("sorts by next renewal, soonest first, computed with today from the clock", async () => {
      // Hoy es 2026-11-30.
      await subscriptions.create(subscription({ name: "Yearly", cycle: "yearly" })); // 2027-01-15
      await subscriptions.create(subscription({ name: "Monthly" })); // 2026-12-15
      await subscriptions.create(
        subscription({ name: "Weekly", cycle: "weekly", startDate: "2026-11-26" }),
      ); // 2026-12-03
      await subscriptions.create(subscription({ name: "Future", startDate: "2026-12-01" })); // 2026-12-01

      expect(await namesFor({ userId: ANA })).toEqual(["Future", "Weekly", "Monthly", "Yearly"]);
    });

    it("breaks ties on the same renewal date by name", async () => {
      await subscriptions.create(subscription({ name: "Spotify" }));
      await subscriptions.create(subscription({ name: "Disney+" }));
      await subscriptions.create(subscription({ name: "Netflix" }));

      expect(await namesFor({ userId: ANA })).toEqual(["Disney+", "Netflix", "Spotify"]);
    });

    it("puts subscriptions without a next renewal last, by name (RN-06)", async () => {
      await subscriptions.create(subscription({ name: "Paused", status: "paused" }));
      await subscriptions.create(subscription({ name: "Yearly", cycle: "yearly" })); // 2027-01-15
      await subscriptions.create(subscription({ name: "Cancelled", status: "cancelled" }));
      await subscriptions.create(subscription({ name: "Monthly" })); // 2026-12-15

      expect(await namesFor({ userId: ANA })).toEqual(["Monthly", "Yearly", "Cancelled", "Paused"]);
    });
  });

  describe("status filter", () => {
    beforeEach(async () => {
      await subscriptions.create(subscription({ name: "Active one" }));
      await subscriptions.create(subscription({ name: "Paused one", status: "paused" }));
      await subscriptions.create(subscription({ name: "Cancelled one", status: "cancelled" }));
      await subscriptions.create(
        subscription({ userId: BEA, name: "Bea paused", status: "paused" }),
      );
    });

    it("returns every status when no filter is given", async () => {
      expect(await namesFor({ userId: ANA })).toEqual([
        "Active one",
        "Cancelled one",
        "Paused one",
      ]);
    });

    it("returns only the subscriptions with the requested status", async () => {
      expect(await namesFor({ userId: ANA, status: "paused" })).toEqual(["Paused one"]);
    });

    it("rejects an unknown status with STATUS_INVALID", async () => {
      expect(await listSubscriptions({ userId: ANA, status: "deleted" })).toEqual({
        ok: false,
        error: "STATUS_INVALID",
      });
    });
  });

  describe("category filter (RF-07, RF-10)", () => {
    beforeEach(async () => {
      await subscriptions.create(subscription({ name: "Netflix", categoryId: "cat-video" }));
      await subscriptions.create(subscription({ name: "Spotify", categoryId: "cat-music" }));
      await subscriptions.create(subscription({ name: "Gym" }));
    });

    it("returns only the subscriptions in the requested category", async () => {
      expect(await namesFor({ userId: ANA, categoryId: "cat-video" })).toEqual(["Netflix"]);
    });

    it("combines the category and status filters", async () => {
      await subscriptions.create(
        subscription({ name: "Disney+", categoryId: "cat-video", status: "paused" }),
      );
      await subscriptions.create(
        subscription({ name: "Tidal", categoryId: "cat-music", status: "paused" }),
      );

      expect(await namesFor({ userId: ANA, categoryId: "cat-video", status: "paused" })).toEqual([
        "Disney+",
      ]);
    });

    it("returns an empty list for a category with no subscriptions of the user", async () => {
      expect(await namesFor({ userId: ANA, categoryId: "cat-unknown" })).toEqual([]);
    });
  });
});
