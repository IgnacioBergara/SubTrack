import { beforeEach, describe, expect, it } from "vitest";
import { makeExportSubscriptions } from "./export-subscriptions";
import type { NewSubscription } from "./ports/subscription-repository";
import { FixedClock } from "./testing/fixed-clock";
import { InMemoryCategoryRepository } from "./testing/in-memory-category-repository";
import { InMemorySubscriptionRepository } from "./testing/in-memory-subscription-repository";

const ANA = "user-ana";
const BEA = "user-bea";

describe("exportSubscriptions (RF-15)", () => {
  let subscriptions: InMemorySubscriptionRepository;
  let categories: InMemoryCategoryRepository;
  let exportSubscriptions: ReturnType<typeof makeExportSubscriptions>;

  function subscription(overrides: Partial<NewSubscription> = {}): NewSubscription {
    return {
      userId: ANA,
      name: "Netflix",
      amountCents: 1_099,
      currency: "USD",
      cycle: "monthly",
      startDate: "2026-01-05",
      status: "active",
      statusChangedAt: new Date("2026-01-05T00:00:00.000Z"),
      categoryId: null,
      ...overrides,
    };
  }

  /** Las filas de datos del CSV, sin el encabezado. */
  async function dataLines(userId = ANA): Promise<string[]> {
    const { csv } = await exportSubscriptions({ userId });
    return csv.split("\r\n").slice(1, -1);
  }

  beforeEach(() => {
    subscriptions = new InMemorySubscriptionRepository();
    categories = new InMemoryCategoryRepository();
    exportSubscriptions = makeExportSubscriptions({
      subscriptions,
      categories,
      clock: new FixedClock("2026-12-03T09:00:00.000Z"),
    });
  });

  it("names the file with today's date", async () => {
    expect((await exportSubscriptions({ userId: ANA })).filename).toBe(
      "subtrack-suscripciones-2026-12-03.csv",
    );
  });

  it("starts with the header even without subscriptions", async () => {
    expect((await exportSubscriptions({ userId: ANA })).csv).toBe(
      "name,category,amount,currency,cycle,startDate,nextRenewal,monthlyCost,status\r\n",
    );
  });

  it("uses the list order: next renewal first, paused and cancelled last (RF-07)", async () => {
    await subscriptions.create(subscription({ name: "Gym", status: "paused" }));
    await subscriptions.create(subscription({ name: "Spotify", startDate: "2026-01-20" }));
    await subscriptions.create(subscription({ name: "Netflix" }));

    expect((await dataLines()).map((line) => line.split(",")[0])).toEqual([
      "Netflix",
      "Spotify",
      "Gym",
    ]);
  });

  it("writes the next renewal and monthly cost computed for today", async () => {
    await subscriptions.create(subscription({ cycle: "yearly", amountCents: 12_000 }));

    expect(await dataLines()).toEqual([
      "Netflix,,120.00,USD,yearly,2026-01-05,2027-01-05,10.00,active",
    ]);
  });

  it("writes each category by name", async () => {
    const streaming = await categories.create({
      userId: ANA,
      name: "Streaming",
      nameKey: "streaming",
    });
    await subscriptions.create(subscription({ categoryId: streaming.id }));

    expect((await dataLines())[0]).toContain("Netflix,Streaming,");
  });

  it("exports only the user's own subscriptions (RN-08)", async () => {
    await subscriptions.create(subscription());
    await subscriptions.create(subscription({ userId: BEA, name: "Gym" }));

    expect((await dataLines()).map((line) => line.split(",")[0])).toEqual(["Netflix"]);
  });
});
