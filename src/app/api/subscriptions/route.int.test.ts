import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { CryptoSessionTokens } from "@/infrastructure/crypto-session-tokens";
import { prisma } from "@/infrastructure/prisma/client";
import { SESSION_COOKIE } from "../auth/session-cookie";
import { POST } from "./route";

const tokens = new CryptoSessionTokens();
const UNAUTHENTICATED = { errors: ["UNAUTHENTICATED"] };
const INVALID_BODY = { errors: ["INVALID_BODY"] };

/**
 * Con un inicio en el futuro, la próxima renovación es la fecha de inicio,
 * así el resultado no depende del día en que corre el test (RNF-08).
 */
const netflix = {
  name: "Netflix",
  amountCents: 12_000,
  cycle: "yearly",
  startDate: "2099-03-01",
  currency: "usd",
};

let anaId: string;
let anaCookie: string;

/** Abre una sesión directamente en la base y devuelve el header Cookie. */
async function openSession(userId: string, expiresAt: Date): Promise<string> {
  const token = tokens.generate();
  await prisma.session.create({ data: { userId, tokenHash: tokens.hash(token), expiresAt } });
  return `${SESSION_COOKIE}=${token}`;
}

function create(body: unknown, cookie?: string): Promise<Response> {
  return POST(
    new Request("http://localhost/api/subscriptions", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

beforeEach(async () => {
  // Borrar los usuarios arrastra sus sesiones y suscripciones.
  await prisma.user.deleteMany();
  const ana = await prisma.user.create({
    data: { email: "ana@example.com", passwordHash: "hash-1" },
  });
  anaId = ana.id;
  anaCookie = await openSession(anaId, new Date("2099-12-31T00:00:00.000Z"));
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("POST /api/subscriptions", () => {
  describe("authenticated (RF-06)", () => {
    it("responds 201 with the subscription, its next renewal and monthly cost", async () => {
      const response = await create(netflix, anaCookie);

      expect(response.status).toBe(201);
      expect(await response.json()).toEqual({
        subscription: {
          id: expect.any(String),
          name: "Netflix",
          amountCents: 12_000,
          currency: "USD",
          cycle: "yearly",
          startDate: "2099-03-01",
          status: "active",
          statusChangedAt: expect.any(String),
          categoryId: null,
          nextRenewal: "2099-03-01",
          monthlyCostCents: 1_000,
        },
      });
    });

    it("stores it for the user of the session", async () => {
      await create(netflix, anaCookie);

      const stored = await prisma.subscription.findFirstOrThrow();
      expect(stored.userId).toBe(anaId);
    });

    it("ignores a userId sent in the body (RN-08)", async () => {
      const bea = await prisma.user.create({
        data: { email: "bea@example.com", passwordHash: "hash-2" },
      });

      await create({ ...netflix, userId: bea.id }, anaCookie);

      const stored = await prisma.subscription.findFirstOrThrow();
      expect(stored.userId).toBe(anaId);
    });

    it("never includes the owner in the response", async () => {
      const response = await create(netflix, anaCookie);

      expect(await response.text()).not.toContain(anaId);
    });
  });

  describe("not authenticated (RF-05)", () => {
    it.each([
      ["there is no session cookie", () => undefined],
      ["the token was never issued", () => `${SESSION_COOKIE}=forged-token`],
      ["the session has expired", () => openSession(anaId, new Date("2000-01-01T00:00:00.000Z"))],
    ])("responds 401 and stores nothing when %s", async (_case, cookieFor) => {
      const response = await create(netflix, await cookieFor());

      expect(response.status).toBe(401);
      expect(await response.json()).toEqual(UNAUTHENTICATED);
      expect(await prisma.subscription.count()).toBe(0);
    });
  });

  describe("invalid subscription (RN-05)", () => {
    it("responds 400 with every validation error and stores nothing", async () => {
      const response = await create(
        { ...netflix, name: " ", amountCents: 0, startDate: "2026-02-30" },
        anaCookie,
      );

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({
        errors: ["NAME_REQUIRED", "AMOUNT_NOT_POSITIVE", "START_DATE_INVALID"],
      });
      expect(await prisma.subscription.count()).toBe(0);
    });
  });

  describe("request body validation (RNF-04)", () => {
    it.each([
      ["is not valid JSON", "{ not json"],
      ["is not an object", [netflix]],
      ["is missing a field", { ...netflix, currency: undefined }],
      ["has a string amount", { ...netflix, amountCents: "12000" }],
      ["has a non-string name", { ...netflix, name: 42 }],
      ["has a numeric categoryId", { ...netflix, categoryId: 7 }],
    ])("responds 400 when the body %s", async (_case, body) => {
      const response = await create(body, anaCookie);

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual(INVALID_BODY);
    });
  });

  describe("category (RF-10)", () => {
    // Asignar categorías es del plan Pro (RF-12).
    beforeEach(async () => {
      await prisma.user.update({ where: { id: anaId }, data: { plan: "pro" } });
    });

    it("assigns one of the user's categories and returns it", async () => {
      const video = await prisma.category.create({
        data: { userId: anaId, name: "Video", nameKey: "video" },
      });

      const response = await create({ ...netflix, categoryId: video.id }, anaCookie);

      expect(response.status).toBe(201);
      expect(await response.json()).toMatchObject({ subscription: { categoryId: video.id } });
      expect(await prisma.subscription.findFirstOrThrow()).toMatchObject({ categoryId: video.id });
    });

    it("responds 400 CATEGORY_NOT_FOUND for another user's category and stores nothing (RN-08)", async () => {
      const bea = await prisma.user.create({
        data: { email: "bea@example.com", passwordHash: "hash-2" },
      });
      const gym = await prisma.category.create({
        data: { userId: bea.id, name: "Gym", nameKey: "gym" },
      });

      const response = await create({ ...netflix, categoryId: gym.id }, anaCookie);

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ errors: ["CATEGORY_NOT_FOUND"] });
      expect(await prisma.subscription.count()).toBe(0);
    });
  });
});

describe("POST /api/subscriptions on the Free plan (RF-12)", () => {
  async function seedActive(count: number) {
    await prisma.subscription.createMany({
      data: Array.from({ length: count }, (_, i) => ({
        userId: anaId,
        name: `Seeded ${i + 1}`,
        amountCents: 1_000,
        currency: "USD",
        cycle: "monthly" as const,
        startDate: new Date("2099-03-01T00:00:00.000Z"),
      })),
    });
  }

  it("responds 403 with an upgrade message for the sixth active subscription (RN-07)", async () => {
    await seedActive(5);

    const response = await create(netflix, anaCookie);

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      errors: ["FREE_PLAN_LIMIT_REACHED"],
      upgrade: { plan: "pro", message: expect.stringMatching(/5 suscripciones activas.*Pro/s) },
    });
    expect(await prisma.subscription.count()).toBe(5);
  });

  it("responds 403 CATEGORIES_REQUIRE_PRO for a subscription with a category and stores nothing", async () => {
    const video = await prisma.category.create({
      data: { userId: anaId, name: "Video", nameKey: "video" },
    });

    const response = await create({ ...netflix, categoryId: video.id }, anaCookie);

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      errors: ["CATEGORIES_REQUIRE_PRO"],
      upgrade: { plan: "pro", message: expect.stringMatching(/categorías.*Pro/s) },
    });
    expect(await prisma.subscription.count()).toBe(0);
  });

  it("responds 201 for the same request on Pro", async () => {
    await prisma.user.update({ where: { id: anaId }, data: { plan: "pro" } });
    await seedActive(5);

    const response = await create(netflix, anaCookie);

    expect(response.status).toBe(201);
    expect(await prisma.subscription.count()).toBe(6);
  });
});
