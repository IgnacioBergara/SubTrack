import { beforeEach, describe, expect, it } from "vitest";
import { makeDeleteSubscription } from "./delete-subscription";
import type { NewSubscription } from "./ports/subscription-repository";
import { InMemorySubscriptionRepository } from "./testing/in-memory-subscription-repository";

const ANA = "user-ana";
const BEA = "user-bea";
const NOT_FOUND = { ok: false, error: "NOT_FOUND" };

function subscription(userId: string, name: string): NewSubscription {
  return {
    userId,
    name,
    amountCents: 1_099,
    currency: "USD",
    cycle: "monthly",
    startDate: "2026-01-15",
    status: "active",
    statusChangedAt: new Date("2026-01-15T10:30:00.000Z"),
    categoryId: null,
  };
}

describe("deleteSubscription (RF-08)", () => {
  let subscriptions: InMemorySubscriptionRepository;
  let deleteSubscription: ReturnType<typeof makeDeleteSubscription>;
  let netflixId: string;

  beforeEach(async () => {
    subscriptions = new InMemorySubscriptionRepository();
    deleteSubscription = makeDeleteSubscription({ subscriptions });
    netflixId = (await subscriptions.create(subscription(ANA, "Netflix"))).id;
  });

  it("deletes the owner's subscription and keeps the others", async () => {
    await subscriptions.create(subscription(ANA, "Spotify"));

    expect(await deleteSubscription({ userId: ANA, id: netflixId })).toEqual({ ok: true });
    expect(subscriptions.all().map((s) => s.name)).toEqual(["Spotify"]);
  });

  it("treats another user's subscription as not found and keeps it (RN-08)", async () => {
    expect(await deleteSubscription({ userId: BEA, id: netflixId })).toEqual(NOT_FOUND);
    expect(subscriptions.all()).toHaveLength(1);
  });

  it("returns NOT_FOUND for an id that does not exist", async () => {
    expect(await deleteSubscription({ userId: ANA, id: "sub-404" })).toEqual(NOT_FOUND);
  });

  it("returns NOT_FOUND when deleting the same subscription twice", async () => {
    await deleteSubscription({ userId: ANA, id: netflixId });

    expect(await deleteSubscription({ userId: ANA, id: netflixId })).toEqual(NOT_FOUND);
  });
});
