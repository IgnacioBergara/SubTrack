import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { Prisma } from "@prisma/client";
import { CryptoSessionTokens } from "@/infrastructure/crypto-session-tokens";
import { prisma } from "@/infrastructure/prisma/client";
import { SESSION_COOKIE } from "../auth/session-cookie";
import { GET } from "./route";

const tokens = new CryptoSessionTokens();
const UNAUTHENTICATED = { errors: ["UNAUTHENTICATED"] };

let anaId: string;
let beaId: string;
let anaCookie: string;

async function openSession(userId: string): Promise<string> {
  const token = tokens.generate();
  await prisma.session.create({
    data: {
      userId,
      tokenHash: tokens.hash(token),
      expiresAt: new Date("2099-12-31T00:00:00.000Z"),
    },
  });
  return `${SESSION_COOKIE}=${token}`;
}

/** `null` = sin cookie (con `undefined` se aplicaría el valor por defecto). */
function dashboard(cookie: string | null = anaCookie) {
  return GET(
    new Request("http://localhost/api/dashboard", { headers: cookie ? { Cookie: cookie } : {} }),
  );
}

async function seedCategory(userId: string, name: string): Promise<string> {
  const category = await prisma.category.create({
    data: { userId, name, nameKey: name.toLowerCase() },
  });
  return category.id;
}

async function seedSubscription(
  data: Partial<Prisma.SubscriptionUncheckedCreateInput> & { userId: string },
) {
  await prisma.subscription.create({
    data: {
      name: "Netflix",
      amountCents: 1_000,
      currency: "USD",
      cycle: "monthly",
      startDate: new Date("2099-03-01T00:00:00.000Z"),
      ...data,
    },
  });
}

beforeEach(async () => {
  // Borrar los usuarios arrastra sus sesiones, suscripciones y categorías.
  await prisma.user.deleteMany();
  anaId = (await prisma.user.create({ data: { email: "ana@example.com", passwordHash: "h" } })).id;
  beaId = (await prisma.user.create({ data: { email: "bea@example.com", passwordHash: "h" } })).id;
  anaCookie = await openSession(anaId);
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("GET /api/dashboard (RF-11)", () => {
  it("responds 200 with no currencies when the user has no subscriptions", async () => {
    const response = await dashboard();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ currencies: [] });
  });

  it("responds 200 with the totals and the breakdown by category name", async () => {
    const videoId = await seedCategory(anaId, "Video");
    await seedSubscription({ userId: anaId, amountCents: 1_500, categoryId: videoId });
    await seedSubscription({
      userId: anaId,
      name: "Dominio",
      amountCents: 12_000,
      cycle: "yearly",
    });

    const response = await dashboard();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      currencies: [
        {
          currency: "USD",
          monthlyCents: 2_500,
          yearlyCents: 30_000,
          categories: [
            { categoryId: videoId, name: "Video", monthlyCents: 1_500, yearlyCents: 18_000 },
            { categoryId: null, name: null, monthlyCents: 1_000, yearlyCents: 12_000 },
          ],
        },
      ],
    });
  });

  it("counts only active subscriptions (RN-06)", async () => {
    await seedSubscription({ userId: anaId, amountCents: 1_000 });
    await seedSubscription({ userId: anaId, amountCents: 5_000, status: "paused" });
    await seedSubscription({ userId: anaId, amountCents: 7_000, status: "cancelled" });

    const { currencies } = await (await dashboard()).json();

    expect(currencies).toMatchObject([{ currency: "USD", monthlyCents: 1_000 }]);
  });

  it("keeps one block per currency, without converting amounts", async () => {
    await seedSubscription({ userId: anaId, currency: "UYU", amountCents: 50_000 });
    await seedSubscription({ userId: anaId, currency: "USD", amountCents: 1_000 });

    const { currencies } = await (await dashboard()).json();

    expect(currencies).toMatchObject([
      { currency: "USD", monthlyCents: 1_000 },
      { currency: "UYU", monthlyCents: 50_000 },
    ]);
  });

  it("shows only the user's own data (RN-08, RNF-05)", async () => {
    const gymId = await seedCategory(beaId, "Gym");
    await seedSubscription({ userId: anaId, amountCents: 1_000 });
    await seedSubscription({ userId: beaId, amountCents: 9_000, categoryId: gymId });

    const body = await (await dashboard()).json();

    expect(body).toEqual({
      currencies: [
        {
          currency: "USD",
          monthlyCents: 1_000,
          yearlyCents: 12_000,
          categories: [{ categoryId: null, name: null, monthlyCents: 1_000, yearlyCents: 12_000 }],
        },
      ],
    });
  });

  it("responds 401 without a session (RF-05)", async () => {
    const response = await dashboard(null);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual(UNAUTHENTICATED);
  });
});
