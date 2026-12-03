import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { toIsoDate } from "@/domain/calendar-date";
import { CryptoSessionTokens } from "@/infrastructure/crypto-session-tokens";
import { prisma } from "@/infrastructure/prisma/client";
import { SESSION_COOKIE } from "../../auth/session-cookie";
import { GET } from "./route";

const tokens = new CryptoSessionTokens();
const UNAUTHENTICATED = { errors: ["UNAUTHENTICATED"] };
const HEADER = "name,category,amount,currency,cycle,startDate,nextRenewal,monthlyCost,status";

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
function download(cookie: string | null = anaCookie) {
  return GET(
    new Request("http://localhost/api/subscriptions/export", {
      headers: cookie ? { Cookie: cookie } : {},
    }),
  );
}

/**
 * Con un inicio en el futuro, la próxima renovación es la fecha de inicio,
 * así el resultado no depende del día en que corre el test (RNF-08).
 */
async function seedSubscription(userId: string, name: string, categoryId: string | null = null) {
  await prisma.subscription.create({
    data: {
      userId,
      name,
      amountCents: 1_099,
      currency: "USD",
      cycle: "monthly",
      startDate: new Date("2099-03-01T00:00:00.000Z"),
      categoryId,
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

describe("GET /api/subscriptions/export (RF-15)", () => {
  it("responds 200 with the user's subscriptions as a CSV download", async () => {
    const video = await prisma.category.create({
      data: { userId: anaId, name: "Video", nameKey: "video" },
    });
    await seedSubscription(anaId, "Netflix", video.id);
    await seedSubscription(beaId, "Gym");

    const response = await download();

    expect(response.status).toBe(200);
    expect(await response.text()).toBe(
      `${HEADER}\r\nNetflix,Video,10.99,USD,monthly,2099-03-01,2099-03-01,10.99,active\r\n`,
    );
  });

  it("sends it as a UTF-8 CSV attachment named with today's date", async () => {
    const response = await download();

    expect(response.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(response.headers.get("content-disposition")).toBe(
      `attachment; filename="subtrack-suscripciones-${toIsoDate(new Date())}.csv"`,
    );
  });

  it("starts with a UTF-8 BOM, so spreadsheets read accents correctly", async () => {
    const bytes = new Uint8Array(await (await download()).arrayBuffer());

    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  });

  it("is never cached: it holds personal data", async () => {
    expect((await download()).headers.get("cache-control")).toBe("no-store");
  });

  it("responds 401 without a session (RF-05)", async () => {
    const response = await download(null);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual(UNAUTHENTICATED);
  });
});
