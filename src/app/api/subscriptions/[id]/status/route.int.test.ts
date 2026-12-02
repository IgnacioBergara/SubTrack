import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { CryptoSessionTokens } from "@/infrastructure/crypto-session-tokens";
import { prisma } from "@/infrastructure/prisma/client";
import { SESSION_COOKIE } from "../../../auth/session-cookie";
import { POST } from "./route";

const tokens = new CryptoSessionTokens();
const CREATED_AT = new Date("2026-01-15T10:30:00.000Z");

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

/** `null` = sin cookie (con `undefined` se aplicaría el valor por defecto). */
function changeStatus(id: string, body: unknown, cookie: string | null = anaCookie) {
  return POST(
    new Request(`http://localhost/api/subscriptions/${id}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    { params: Promise.resolve({ id }) },
  );
}

async function stored() {
  return prisma.subscription.findUniqueOrThrow({ where: { id: netflixId } });
}

async function setStatus(status: "active" | "paused" | "cancelled") {
  await prisma.subscription.update({ where: { id: netflixId }, data: { status } });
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
      userId: ana.id,
      name: "Netflix",
      amountCents: 1_099,
      currency: "USD",
      cycle: "monthly",
      startDate: new Date("2099-03-01T00:00:00.000Z"),
      statusChangedAt: CREATED_AT,
    },
  });
  netflixId = netflix.id;
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("POST /api/subscriptions/:id/status", () => {
  describe("allowed changes (RF-09)", () => {
    it("pauses an active subscription and responds 200 with the view (RN-06)", async () => {
      const response = await changeStatus(netflixId, { action: "pause" });

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        subscription: {
          id: netflixId,
          name: "Netflix",
          amountCents: 1_099,
          currency: "USD",
          cycle: "monthly",
          startDate: "2099-03-01",
          status: "paused",
          statusChangedAt: expect.any(String),
          categoryId: null,
          nextRenewal: null,
          monthlyCostCents: 0,
        },
      });
    });

    it("records the new status with the instant of the change", async () => {
      const before = Date.now();
      await changeStatus(netflixId, { action: "cancel" });
      const after = Date.now();

      const { status, statusChangedAt } = await stored();
      expect(status).toBe("cancelled");
      expect(statusChangedAt.getTime()).toBeGreaterThanOrEqual(before);
      expect(statusChangedAt.getTime()).toBeLessThanOrEqual(after);
    });

    it("resumes a paused subscription", async () => {
      await setStatus("paused");

      const response = await changeStatus(netflixId, { action: "resume" });

      expect(response.status).toBe(200);
      expect(await stored()).toMatchObject({ status: "active" });
    });
  });

  describe("rejected changes", () => {
    it("responds 409 INVALID_TRANSITION and keeps the subscription as it was", async () => {
      await setStatus("cancelled");

      const response = await changeStatus(netflixId, { action: "resume" });

      expect(response.status).toBe(409);
      expect(await response.json()).toEqual({ errors: ["INVALID_TRANSITION"] });
      expect(await stored()).toMatchObject({ status: "cancelled", statusChangedAt: CREATED_AT });
    });

    it("responds 400 ACTION_INVALID for an unknown action", async () => {
      const response = await changeStatus(netflixId, { action: "delete" });

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ errors: ["ACTION_INVALID"] });
    });

    it.each([
      ["is not valid JSON", "{ not json"],
      ["is not an object", ["pause"]],
      ["has no action", {}],
      ["has a non-string action", { action: 1 }],
    ])("responds 400 INVALID_BODY when the body %s (RNF-04)", async (_case, body) => {
      const response = await changeStatus(netflixId, body);

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ errors: ["INVALID_BODY"] });
    });
  });

  describe("not the owner (RN-08, RNF-05)", () => {
    it("responds 404 for another user's subscription and keeps it as it was", async () => {
      const response = await changeStatus(netflixId, { action: "pause" }, beaCookie);

      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ errors: ["NOT_FOUND"] });
      expect(await stored()).toMatchObject({ status: "active" });
    });

    it("responds the same 404 for an id that does not exist", async () => {
      const response = await changeStatus("missing-id", { action: "pause" });

      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ errors: ["NOT_FOUND"] });
    });
  });

  it("responds 401 without a session and keeps the subscription (RF-05)", async () => {
    const response = await changeStatus(netflixId, { action: "pause" }, null);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ errors: ["UNAUTHENTICATED"] });
    expect(await stored()).toMatchObject({ status: "active" });
  });
});

describe("POST /api/subscriptions/:id/status on the Free plan (RF-12)", () => {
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

  it("responds 403 with an upgrade message when resuming would exceed 5 active (RN-07)", async () => {
    await setStatus("paused");
    await seedActive(5);

    const response = await changeStatus(netflixId, { action: "resume" });

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      errors: ["FREE_PLAN_LIMIT_REACHED"],
      upgrade: { plan: "pro", message: expect.stringMatching(/5 suscripciones activas.*Pro/s) },
    });
    expect(await stored()).toMatchObject({ status: "paused" });
  });

  it("still pauses with more than 5 active (RN-10)", async () => {
    await seedActive(6);

    const response = await changeStatus(netflixId, { action: "pause" });

    expect(response.status).toBe(200);
  });
});
