import { beforeEach, describe, expect, it } from "vitest";
import { makeGetExpenseDashboard } from "./get-expense-dashboard";
import type { NewSubscription } from "./ports/subscription-repository";
import { InMemoryCategoryRepository } from "./testing/in-memory-category-repository";
import { InMemorySubscriptionRepository } from "./testing/in-memory-subscription-repository";

const ANA = "user-ana";
const BEA = "user-bea";

function subscription(overrides: Partial<NewSubscription>): NewSubscription {
  return {
    userId: ANA,
    name: "Netflix",
    amountCents: 1_000,
    currency: "USD",
    cycle: "monthly",
    startDate: "2026-01-15",
    status: "active",
    statusChangedAt: new Date("2026-01-15T10:30:00.000Z"),
    categoryId: null,
    ...overrides,
  };
}

describe("getExpenseDashboard (RF-11)", () => {
  let subscriptions: InMemorySubscriptionRepository;
  let categories: InMemoryCategoryRepository;
  let getExpenseDashboard: ReturnType<typeof makeGetExpenseDashboard>;

  beforeEach(() => {
    subscriptions = new InMemorySubscriptionRepository();
    categories = new InMemoryCategoryRepository();
    getExpenseDashboard = makeGetExpenseDashboard({ subscriptions, categories });
  });

  it("returns no currencies when the user has no subscriptions", async () => {
    expect(await getExpenseDashboard({ userId: ANA })).toEqual({ currencies: [] });
  });

  it("returns the totals and the breakdown with the category names", async () => {
    const video = await categories.create({ userId: ANA, name: "Video", nameKey: "video" });
    await subscriptions.create(subscription({ amountCents: 1_500, categoryId: video.id }));
    await subscriptions.create(subscription({ amountCents: 12_000, cycle: "yearly" }));

    expect(await getExpenseDashboard({ userId: ANA })).toEqual({
      currencies: [
        {
          currency: "USD",
          monthlyCents: 2_500,
          yearlyCents: 30_000,
          categories: [
            { categoryId: video.id, name: "Video", monthlyCents: 1_500, yearlyCents: 18_000 },
            { categoryId: null, name: null, monthlyCents: 1_000, yearlyCents: 12_000 },
          ],
        },
      ],
    });
  });

  it("counts only the user's own subscriptions (RN-08)", async () => {
    await subscriptions.create(subscription({ amountCents: 1_000 }));
    await subscriptions.create(subscription({ userId: BEA, amountCents: 9_000 }));

    const { currencies } = await getExpenseDashboard({ userId: ANA });

    expect(currencies).toMatchObject([{ monthlyCents: 1_000 }]);
  });

  it("counts only active subscriptions (RN-06)", async () => {
    await subscriptions.create(subscription({ amountCents: 1_000 }));
    await subscriptions.create(subscription({ amountCents: 5_000, status: "paused" }));
    await subscriptions.create(subscription({ amountCents: 7_000, status: "cancelled" }));

    const { currencies } = await getExpenseDashboard({ userId: ANA });

    expect(currencies).toMatchObject([{ monthlyCents: 1_000 }]);
  });

  it("keeps one block per currency", async () => {
    await subscriptions.create(subscription({ currency: "UYU", amountCents: 50_000 }));
    await subscriptions.create(subscription({ currency: "USD", amountCents: 1_000 }));

    const { currencies } = await getExpenseDashboard({ userId: ANA });

    expect(currencies.map((c) => c.currency)).toEqual(["USD", "UYU"]);
  });

  it("leaves the name null when the category is not among the user's", async () => {
    // La FK lo impide en la base; el panel igual no se rompe si llega un id desconocido.
    await subscriptions.create(subscription({ categoryId: "cat-unknown" }));

    const { currencies } = await getExpenseDashboard({ userId: ANA });

    expect(currencies[0]?.categories).toEqual([
      { categoryId: "cat-unknown", name: null, monthlyCents: 1_000, yearlyCents: 12_000 },
    ]);
  });

  it("asks the repository only for active subscriptions", async () => {
    const filters: unknown[] = [];
    const findByUser = subscriptions.findByUser.bind(subscriptions);
    subscriptions.findByUser = async (userId, filter) => {
      filters.push(filter);
      return findByUser(userId, filter);
    };

    await getExpenseDashboard({ userId: ANA });

    expect(filters).toEqual([{ status: "active" }]);
  });
});
