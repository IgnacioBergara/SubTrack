import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { CryptoSessionTokens } from "@/infrastructure/crypto-session-tokens";
import { prisma } from "@/infrastructure/prisma/client";
import { SESSION_COOKIE } from "../../auth/session-cookie";
import { DELETE, PATCH } from "./route";

const tokens = new CryptoSessionTokens();
const NOT_FOUND = { errors: ["NOT_FOUND"] };
const UNAUTHENTICATED = { errors: ["UNAUTHENTICATED"] };
const INVALID_BODY = { errors: ["INVALID_BODY"] };

let anaId: string;
let anaCookie: string;
let beaCookie: string;
let netflixId: string;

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

function contextFor(id: string) {
  return { params: Promise.resolve({ id }) };
}

/** `null` = sin cookie (con `undefined` se aplicaría el valor por defecto). */
function patch(id: string, body: unknown, cookie: string | null = anaCookie) {
  return PATCH(
    new Request(`http://localhost/api/subscriptions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    contextFor(id),
  );
}

function remove(id: string, cookie: string | null = anaCookie) {
  return DELETE(
    new Request(`http://localhost/api/subscriptions/${id}`, {
      method: "DELETE",
      headers: cookie ? { Cookie: cookie } : {},
    }),
    contextFor(id),
  );
}

async function stored() {
  return prisma.subscription.findUnique({ where: { id: netflixId } });
}

beforeEach(async () => {
  // Borrar los usuarios arrastra sus sesiones y suscripciones.
  await prisma.user.deleteMany();
  const ana = await prisma.user.create({ data: { email: "ana@example.com", passwordHash: "h" } });
  const bea = await prisma.user.create({ data: { email: "bea@example.com", passwordHash: "h" } });
  anaId = ana.id;
  anaCookie = await openSession(ana.id);
  beaCookie = await openSession(bea.id);

  const netflix = await prisma.subscription.create({
    data: {
      userId: anaId,
      name: "Netflix",
      amountCents: 1_099,
      currency: "USD",
      cycle: "monthly",
      startDate: new Date("2099-03-01T00:00:00.000Z"),
    },
  });
  netflixId = netflix.id;
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("PATCH /api/subscriptions/:id", () => {
  describe("owner (RF-08)", () => {
    it("responds 200 with the updated view", async () => {
      const response = await patch(netflixId, {
        name: "Netflix Premium",
        amountCents: 24_000,
        cycle: "yearly",
        startDate: "2099-05-01",
      });

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        subscription: {
          id: netflixId,
          name: "Netflix Premium",
          amountCents: 24_000,
          currency: "USD",
          cycle: "yearly",
          startDate: "2099-05-01",
          status: "active",
          statusChangedAt: expect.any(String),
          categoryId: null,
          nextRenewal: "2099-05-01",
          monthlyCostCents: 2_000,
        },
      });
    });

    it("changes only the fields sent", async () => {
      await patch(netflixId, { currency: "uyu" });

      expect(await stored()).toMatchObject({
        name: "Netflix",
        amountCents: 1_099,
        currency: "UYU",
        cycle: "monthly",
      });
    });

    it("ignores status and userId sent in the body", async () => {
      const bea = await prisma.user.findUniqueOrThrow({ where: { email: "bea@example.com" } });

      await patch(netflixId, { name: "Renamed", status: "cancelled", userId: bea.id });

      expect(await stored()).toMatchObject({ name: "Renamed", status: "active", userId: anaId });
    });

    it("responds 400 with every validation error and changes nothing (RN-05)", async () => {
      const response = await patch(netflixId, { name: "", amountCents: 0 });

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ errors: ["NAME_REQUIRED", "AMOUNT_NOT_POSITIVE"] });
      expect(await stored()).toMatchObject({ name: "Netflix", amountCents: 1_099 });
    });
  });

  describe("category (RF-10)", () => {
    // Asignar categorías es del plan Pro (RF-12).
    beforeEach(async () => {
      await prisma.user.update({ where: { id: anaId }, data: { plan: "pro" } });
    });

    it("assigns one of the user's categories and removes it with null", async () => {
      const video = await prisma.category.create({
        data: { userId: anaId, name: "Video", nameKey: "video" },
      });

      const assigned = await patch(netflixId, { categoryId: video.id });
      expect(assigned.status).toBe(200);
      expect(await assigned.json()).toMatchObject({ subscription: { categoryId: video.id } });

      const removed = await patch(netflixId, { categoryId: null });
      expect(removed.status).toBe(200);
      expect(await stored()).toMatchObject({ categoryId: null });
    });

    it("responds 400 CATEGORY_NOT_FOUND for another user's category and changes nothing", async () => {
      const bea = await prisma.user.findUniqueOrThrow({ where: { email: "bea@example.com" } });
      const gym = await prisma.category.create({
        data: { userId: bea.id, name: "Gym", nameKey: "gym" },
      });

      const response = await patch(netflixId, { categoryId: gym.id });

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ errors: ["CATEGORY_NOT_FOUND"] });
      expect(await stored()).toMatchObject({ categoryId: null });
    });

    it("responds 400 INVALID_BODY for a numeric categoryId", async () => {
      const response = await patch(netflixId, { categoryId: 7 });

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual(INVALID_BODY);
    });
  });

  describe("not the owner (RN-08, RNF-05)", () => {
    it("responds 404 for another user's subscription and changes nothing", async () => {
      const response = await patch(netflixId, { name: "Hijacked" }, beaCookie);

      expect(response.status).toBe(404);
      expect(await response.json()).toEqual(NOT_FOUND);
      expect(await stored()).toMatchObject({ name: "Netflix" });
    });

    it("responds the same 404 for an id that does not exist", async () => {
      const response = await patch("missing-id", { name: "Ghost" });

      expect(response.status).toBe(404);
      expect(await response.json()).toEqual(NOT_FOUND);
    });
  });

  describe("request body validation (RNF-04)", () => {
    it.each([
      ["is not valid JSON", "{ not json"],
      ["is not an object", ["Netflix"]],
      ["has a string amount", { amountCents: "1099" }],
      ["has a non-string name", { name: 42 }],
      ["has a null field", { currency: null }],
    ])("responds 400 when the body %s", async (_case, body) => {
      const response = await patch(netflixId, body);

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual(INVALID_BODY);
    });
  });

  it("responds 401 without a session (RF-05)", async () => {
    const response = await patch(netflixId, { name: "Anonymous" }, null);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual(UNAUTHENTICATED);
    expect(await stored()).toMatchObject({ name: "Netflix" });
  });
});

describe("DELETE /api/subscriptions/:id", () => {
  it("responds 204 and deletes the owner's subscription (RF-08)", async () => {
    const response = await remove(netflixId);

    expect(response.status).toBe(204);
    expect(await stored()).toBeNull();
  });

  it("responds 404 for another user's subscription and keeps it (RN-08, RNF-05)", async () => {
    const response = await remove(netflixId, beaCookie);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual(NOT_FOUND);
    expect(await stored()).not.toBeNull();
  });

  it("responds the same 404 for an id that does not exist", async () => {
    const response = await remove("missing-id");

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual(NOT_FOUND);
  });

  it("responds 401 without a session and keeps the subscription (RF-05)", async () => {
    const response = await remove(netflixId, null);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual(UNAUTHENTICATED);
    expect(await stored()).not.toBeNull();
  });
});

describe("PATCH /api/subscriptions/:id on the Free plan (RF-12, RN-10)", () => {
  /** Suma activas a las de Ana; Netflix ya es una. */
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

  it("responds 403 with an upgrade message while more than 5 are active", async () => {
    await seedActive(5);

    const response = await patch(netflixId, { name: "Netflix Premium" });

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      errors: ["FREE_PLAN_READ_ONLY"],
      upgrade: { plan: "pro", message: expect.stringMatching(/solo lectura.*Pro/s) },
    });
    expect(await stored()).toMatchObject({ name: "Netflix" });
  });

  it("responds 403 CATEGORIES_REQUIRE_PRO when assigning a category and changes nothing", async () => {
    const video = await prisma.category.create({
      data: { userId: anaId, name: "Video", nameKey: "video" },
    });

    const response = await patch(netflixId, { categoryId: video.id });

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      errors: ["CATEGORIES_REQUIRE_PRO"],
      upgrade: { plan: "pro", message: expect.stringMatching(/categorías.*Pro/s) },
    });
    expect(await stored()).toMatchObject({ categoryId: null });
  });

  it("responds 200 again once the user is back at 5 active", async () => {
    await seedActive(4);

    const response = await patch(netflixId, { name: "Netflix Premium" });

    expect(response.status).toBe(200);
  });

  it("still lets the user delete, to get back under the limit", async () => {
    await seedActive(5);

    const response = await remove(netflixId);

    expect(response.status).toBe(204);
  });
});
