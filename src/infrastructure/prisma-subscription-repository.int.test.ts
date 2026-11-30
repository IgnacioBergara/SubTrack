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

  describe("findByUser", () => {
    let beaId: string;

    beforeEach(async () => {
      const bea = await prisma.user.create({
        data: { email: "bea@example.com", passwordHash: "hash-2" },
      });
      beaId = bea.id;
    });

    it("returns an empty list when the user has no subscriptions", async () => {
      expect(await subscriptions.findByUser(anaId)).toEqual([]);
    });

    it("returns only the user's subscriptions, mapped to the domain (RN-08)", async () => {
      const mine = await subscriptions.create(netflixFor(anaId));
      await subscriptions.create({ ...netflixFor(beaId), name: "Bea's gym" });

      expect(await subscriptions.findByUser(anaId)).toEqual([mine]);
    });

    it("returns every status when no filter is given", async () => {
      await subscriptions.create(netflixFor(anaId));
      await subscriptions.create({ ...netflixFor(anaId), status: "paused" });
      await subscriptions.create({ ...netflixFor(anaId), status: "cancelled" });

      const statuses = (await subscriptions.findByUser(anaId)).map((s) => s.status).sort();
      expect(statuses).toEqual(["active", "cancelled", "paused"]);
    });

    it("filters by status within the user's subscriptions", async () => {
      const paused = await subscriptions.create({ ...netflixFor(anaId), status: "paused" });
      await subscriptions.create(netflixFor(anaId));
      await subscriptions.create({ ...netflixFor(beaId), status: "paused" });

      expect(await subscriptions.findByUser(anaId, { status: "paused" })).toEqual([paused]);
    });
  });

  it("deletes the user's subscriptions when the user is deleted", async () => {
    const created = await subscriptions.create(netflixFor(anaId));

    await prisma.user.delete({ where: { id: anaId } });

    expect(await prisma.subscription.findUnique({ where: { id: created.id } })).toBeNull();
  });
});
