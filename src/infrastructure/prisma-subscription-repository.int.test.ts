import { PrismaClient } from "@prisma/client";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { NewSubscription } from "@/application/ports/subscription-repository";
import type { Subscription } from "@/domain/subscription";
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
    statusChangedAt: new Date("2026-01-31T10:30:00.123Z"),
    categoryId: null,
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

  describe("operations on a single subscription (RN-08)", () => {
    let beaId: string;
    let netflix: Subscription;

    beforeEach(async () => {
      const bea = await prisma.user.create({
        data: { email: "bea@example.com", passwordHash: "hash-2" },
      });
      beaId = bea.id;
      netflix = await subscriptions.create(netflixFor(anaId));
    });

    describe("findOwned", () => {
      it("returns the subscription to its owner", async () => {
        expect(await subscriptions.findOwned(anaId, netflix.id)).toEqual(netflix);
      });

      it("returns null to another user", async () => {
        expect(await subscriptions.findOwned(beaId, netflix.id)).toBeNull();
      });

      it("returns null for an id that does not exist", async () => {
        expect(await subscriptions.findOwned(anaId, "missing-id")).toBeNull();
      });
    });

    describe("updateOwned", () => {
      const changes = {
        name: "Netflix Premium",
        amountCents: 2_499,
        currency: "UYU",
        cycle: "yearly",
        startDate: "2024-02-29",
        categoryId: null,
      } as const;

      it("updates the editable fields and returns the result", async () => {
        const updated = await subscriptions.updateOwned(anaId, netflix.id, changes);

        expect(updated).toEqual({ ...netflix, ...changes });
        expect(await subscriptions.findOwned(anaId, netflix.id)).toEqual({
          ...netflix,
          ...changes,
        });
      });

      it("keeps the owner and the status", async () => {
        await prisma.subscription.update({ where: { id: netflix.id }, data: { status: "paused" } });

        const updated = await subscriptions.updateOwned(anaId, netflix.id, changes);

        expect(updated).toMatchObject({ userId: anaId, status: "paused" });
      });

      it("returns null and changes nothing for another user", async () => {
        expect(await subscriptions.updateOwned(beaId, netflix.id, changes)).toBeNull();
        expect(await subscriptions.findOwned(anaId, netflix.id)).toEqual(netflix);
      });

      it("returns null for an id that does not exist", async () => {
        expect(await subscriptions.updateOwned(anaId, "missing-id", changes)).toBeNull();
      });
    });

    describe("updateStatusOwned (RF-09)", () => {
      const changedAt = new Date("2026-12-01T08:15:00.456Z");

      it("changes the status and its instant and returns the result", async () => {
        const updated = await subscriptions.updateStatusOwned(
          anaId,
          netflix.id,
          "paused",
          changedAt,
        );

        const expected = { ...netflix, status: "paused", statusChangedAt: changedAt };
        expect(updated).toEqual(expected);
        expect(await subscriptions.findOwned(anaId, netflix.id)).toEqual(expected);
      });

      it("returns null and changes nothing for another user", async () => {
        expect(
          await subscriptions.updateStatusOwned(beaId, netflix.id, "cancelled", changedAt),
        ).toBeNull();
        expect(await subscriptions.findOwned(anaId, netflix.id)).toEqual(netflix);
      });

      it("returns null for an id that does not exist", async () => {
        expect(
          await subscriptions.updateStatusOwned(anaId, "missing-id", "paused", changedAt),
        ).toBeNull();
      });
    });

    describe("deleteOwned", () => {
      it("deletes the owner's subscription and returns true", async () => {
        expect(await subscriptions.deleteOwned(anaId, netflix.id)).toBe(true);
        expect(await subscriptions.findOwned(anaId, netflix.id)).toBeNull();
      });

      it("returns false and keeps the subscription for another user", async () => {
        expect(await subscriptions.deleteOwned(beaId, netflix.id)).toBe(false);
        expect(await subscriptions.findOwned(anaId, netflix.id)).toEqual(netflix);
      });

      it("returns false for an id that does not exist", async () => {
        expect(await subscriptions.deleteOwned(anaId, "missing-id")).toBe(false);
      });
    });
  });

  it("deletes the user's subscriptions when the user is deleted", async () => {
    const created = await subscriptions.create(netflixFor(anaId));

    await prisma.user.delete({ where: { id: anaId } });

    expect(await prisma.subscription.findUnique({ where: { id: created.id } })).toBeNull();
  });
});
