import { PrismaClient } from "@prisma/client";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { NewSubscription } from "@/application/ports/subscription-repository";
import { PrismaSubscriptionRepository } from "./prisma-subscription-repository";

const prisma = new PrismaClient();
const subscriptions = new PrismaSubscriptionRepository(prisma);

let anaId: string;

function netflixFor(userId: string): NewSubscription {
  return {
    userId,
    name: "Netflix",
    amountCents: 1_099,
    currency: "USD",
    cycle: "monthly",
    startDate: "2026-01-31",
    status: "active",
  };
}

beforeEach(async () => {
  // Borrar los usuarios arrastra sus sesiones y suscripciones.
  await prisma.user.deleteMany();
  const ana = await prisma.user.create({
    data: { email: "ana@example.com", passwordHash: "hash-1" },
  });
  anaId = ana.id;
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("PrismaSubscriptionRepository", () => {
  describe("create", () => {
    it("persists the subscription and returns it with a generated id", async () => {
      const created = await subscriptions.create(netflixFor(anaId));

      expect(created).toEqual({ id: expect.any(String), ...netflixFor(anaId) });
    });

    it.each(["2026-01-31", "2026-01-01", "2024-02-29", "2026-12-31"])(
      "keeps the start date %s exactly, with no time zone shift",
      async (startDate) => {
        const created = await subscriptions.create({ ...netflixFor(anaId), startDate });

        expect(created.startDate).toBe(startDate);
      },
    );

    it("creates independent subscriptions for the same user", async () => {
      const first = await subscriptions.create(netflixFor(anaId));
      const second = await subscriptions.create({ ...netflixFor(anaId), name: "Spotify" });

      expect(first.id).not.toBe(second.id);
    });
  });

  it("deletes the user's subscriptions when the user is deleted", async () => {
    const created = await subscriptions.create(netflixFor(anaId));

    await prisma.user.delete({ where: { id: anaId } });

    expect(await prisma.subscription.findUnique({ where: { id: created.id } })).toBeNull();
  });
});
