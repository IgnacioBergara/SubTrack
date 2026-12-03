import { PrismaClient } from "@prisma/client";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaRenewalAlertRepository } from "./prisma-renewal-alert-repository";

const prisma = new PrismaClient();
const alerts = new PrismaRenewalAlertRepository(prisma);

const CLAIMED_AT = new Date("2026-12-03T09:00:00.000Z");

let netflixId: string;
let spotifyId: string;

async function createSubscription(userId: string, name: string): Promise<string> {
  const subscription = await prisma.subscription.create({
    data: {
      userId,
      name,
      amountCents: 1_099,
      currency: "USD",
      cycle: "monthly",
      startDate: new Date("2026-01-05T00:00:00.000Z"),
    },
  });
  return subscription.id;
}

function stored() {
  return prisma.renewalAlert.findMany({
    select: { subscriptionId: true, renewalDate: true, claimedAt: true },
  });
}

beforeEach(async () => {
  // Borrar los usuarios arrastra sus suscripciones y los avisos de esas suscripciones.
  await prisma.user.deleteMany();
  const ana = await prisma.user.create({ data: { email: "ana@example.com", passwordHash: "h" } });
  netflixId = await createSubscription(ana.id, "Netflix");
  spotifyId = await createSubscription(ana.id, "Spotify");
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("PrismaRenewalAlertRepository (RF-14)", () => {
  describe("claim", () => {
    it("reserves a new alert and stores its renewal date and instant", async () => {
      expect(
        await alerts.claim({ subscriptionId: netflixId, renewalDate: "2026-12-05" }, CLAIMED_AT),
      ).toBe(true);

      expect(await stored()).toEqual([
        {
          subscriptionId: netflixId,
          renewalDate: new Date("2026-12-05T00:00:00.000Z"),
          claimedAt: CLAIMED_AT,
        },
      ]);
    });

    it("answers false for an alert already claimed and keeps a single row (RN-09)", async () => {
      const key = { subscriptionId: netflixId, renewalDate: "2026-12-05" };
      await alerts.claim(key, CLAIMED_AT);

      expect(await alerts.claim(key, new Date("2026-12-04T09:00:00.000Z"))).toBe(false);
      expect(await stored()).toHaveLength(1);
    });

    it("lets one of two simultaneous claims win (RN-09)", async () => {
      const key = { subscriptionId: netflixId, renewalDate: "2026-12-05" };

      const results = await Promise.all([
        alerts.claim(key, CLAIMED_AT),
        alerts.claim(key, CLAIMED_AT),
      ]);

      expect(results.sort()).toEqual([false, true]);
      expect(await stored()).toHaveLength(1);
    });

    it("treats another renewal date or another subscription as a new alert", async () => {
      await alerts.claim({ subscriptionId: netflixId, renewalDate: "2026-12-05" }, CLAIMED_AT);

      expect(
        await alerts.claim({ subscriptionId: netflixId, renewalDate: "2027-01-05" }, CLAIMED_AT),
      ).toBe(true);
      expect(
        await alerts.claim({ subscriptionId: spotifyId, renewalDate: "2026-12-05" }, CLAIMED_AT),
      ).toBe(true);
    });
  });

  describe("release", () => {
    it("frees the alert so it can be claimed again", async () => {
      const key = { subscriptionId: netflixId, renewalDate: "2026-12-05" };
      await alerts.claim(key, CLAIMED_AT);

      await alerts.release(key);

      expect(await stored()).toEqual([]);
      expect(await alerts.claim(key, CLAIMED_AT)).toBe(true);
    });

    it("only frees that alert", async () => {
      await alerts.claim({ subscriptionId: netflixId, renewalDate: "2026-12-05" }, CLAIMED_AT);
      await alerts.claim({ subscriptionId: spotifyId, renewalDate: "2026-12-05" }, CLAIMED_AT);

      await alerts.release({ subscriptionId: netflixId, renewalDate: "2026-12-05" });

      expect(await stored()).toMatchObject([{ subscriptionId: spotifyId }]);
    });

    it("does nothing for an alert that was never claimed", async () => {
      await expect(
        alerts.release({ subscriptionId: netflixId, renewalDate: "2026-12-05" }),
      ).resolves.toBeUndefined();
    });
  });

  it("deletes a subscription's alerts together with the subscription", async () => {
    await alerts.claim({ subscriptionId: netflixId, renewalDate: "2026-12-05" }, CLAIMED_AT);

    await prisma.subscription.delete({ where: { id: netflixId } });

    expect(await stored()).toEqual([]);
  });
});
