import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { CryptoSessionTokens } from "@/infrastructure/crypto-session-tokens";
import { prisma } from "@/infrastructure/prisma/client";
import { SESSION_COOKIE } from "../auth/session-cookie";
import { GET } from "./route";

const tokens = new CryptoSessionTokens();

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
function list(query = "", cookie: string | null = anaCookie): Promise<Response> {
  return GET(
    new Request(`http://localhost/api/subscriptions${query}`, {
      headers: cookie ? { Cookie: cookie } : {},
    }),
  );
}

async function namesIn(response: Response): Promise<string[]> {
  const body = (await response.json()) as { subscriptions: { name: string }[] };
  return body.subscriptions.map((s) => s.name);
}

/**
 * Inserta directo en la base. Con inicios en el futuro, la próxima renovación es la fecha
 * de inicio, así el orden no depende del día en que corre el test (RNF-08).
 */
async function seed(
  userId: string,
  name: string,
  startDate: string,
  status: "active" | "paused" | "cancelled" = "active",
) {
  await prisma.subscription.create({
    data: {
      userId,
      name,
      amountCents: 1_099,
      currency: "USD",
      cycle: "monthly",
      startDate: new Date(`${startDate}T00:00:00.000Z`),
      status,
    },
  });
}

beforeEach(async () => {
  // Borrar los usuarios arrastra sus sesiones y suscripciones.
  await prisma.user.deleteMany();
  const ana = await prisma.user.create({ data: { email: "ana@example.com", passwordHash: "h" } });
  const bea = await prisma.user.create({ data: { email: "bea@example.com", passwordHash: "h" } });
  anaId = ana.id;
  beaId = bea.id;
  anaCookie = await openSession(anaId);
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("GET /api/subscriptions", () => {
  describe("authenticated (RF-07)", () => {
    it("responds 200 with an empty list when the user has no subscriptions", async () => {
      const response = await list();

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ subscriptions: [] });
    });

    it("returns each subscription as a view with next renewal and monthly cost", async () => {
      await seed(anaId, "Netflix", "2099-03-01");

      expect(await (await list()).json()).toEqual({
        subscriptions: [
          {
            id: expect.any(String),
            name: "Netflix",
            amountCents: 1_099,
            currency: "USD",
            cycle: "monthly",
            startDate: "2099-03-01",
            status: "active",
            statusChangedAt: expect.any(String),
            categoryId: null,
            nextRenewal: "2099-03-01",
            monthlyCostCents: 1_099,
          },
        ],
      });
    });

    it("never returns another user's subscriptions (RN-08, RNF-05)", async () => {
      await seed(anaId, "Netflix", "2099-03-01");
      await seed(beaId, "Bea's gym", "2099-01-01");

      const response = await list();

      expect(await namesIn(response.clone())).toEqual(["Netflix"]);
      expect(await response.text()).not.toContain(beaId);
    });

    it("sorts by next renewal, soonest first, and then by name", async () => {
      await seed(anaId, "March", "2099-03-01");
      await seed(anaId, "January B", "2099-01-15");
      await seed(anaId, "February", "2099-02-01");
      await seed(anaId, "January A", "2099-01-15");

      expect(await namesIn(await list())).toEqual(["January A", "January B", "February", "March"]);
    });
  });

  describe("category filter (RF-07, RF-10)", () => {
    it("returns only the user's subscriptions in the requested category", async () => {
      const video = await prisma.category.create({
        data: { userId: anaId, name: "Video", nameKey: "video" },
      });
      await seed(anaId, "Netflix", "2099-01-01");
      await seed(anaId, "Spotify", "2099-02-01");
      await prisma.subscription.updateMany({
        where: { name: "Netflix" },
        data: { categoryId: video.id },
      });

      const response = await list(`?categoryId=${video.id}`);

      expect(await response.json()).toMatchObject({
        subscriptions: [{ name: "Netflix", categoryId: video.id }],
      });
    });
  });

  describe("status filter (RF-07)", () => {
    beforeEach(async () => {
      await seed(anaId, "Active one", "2099-01-01");
      await seed(anaId, "Paused one", "2099-02-01", "paused");
      await seed(anaId, "Cancelled one", "2099-03-01", "cancelled");
      await seed(beaId, "Bea paused", "2099-01-01", "paused");
    });

    it("returns only the user's subscriptions with the requested status", async () => {
      expect(await namesIn(await list("?status=paused"))).toEqual(["Paused one"]);
    });

    it.each([
      ["an unknown status", "?status=deleted"],
      ["an empty status", "?status="],
    ])("responds 400 STATUS_INVALID for %s", async (_case, query) => {
      const response = await list(query);

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ errors: ["STATUS_INVALID"] });
    });
  });

  it.each([
    ["there is no session cookie", null],
    ["the token was never issued", `${SESSION_COOKIE}=forged-token`],
  ])("responds 401 when %s (RF-05)", async (_case, cookie) => {
    const response = await list("", cookie);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ errors: ["UNAUTHENTICATED"] });
  });

  it("lists 500 subscriptions in under 300 ms (RNF-06)", async () => {
    await prisma.subscription.createMany({
      data: Array.from({ length: 500 }, (_, i) => ({
        userId: anaId,
        name: `Subscription ${i}`,
        amountCents: 100 + i,
        currency: "USD",
        // Mezcla de ciclos para que el cálculo de renovación no sea siempre el mismo.
        cycle: i % 2 === 0 ? ("monthly" as const) : ("weekly" as const),
        startDate: new Date(Date.UTC(2020, 0, 1 + i)),
      })),
    });
    // Primera llamada para calentar la conexión; se mide la segunda.
    await list();

    const started = performance.now();
    const response = await list();
    const elapsed = performance.now() - started;

    expect(await namesIn(response)).toHaveLength(500);
    expect(elapsed).toBeLessThan(300);
  });
});
