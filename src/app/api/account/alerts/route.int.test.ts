import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { CryptoSessionTokens } from "@/infrastructure/crypto-session-tokens";
import { prisma } from "@/infrastructure/prisma/client";
import { SESSION_COOKIE } from "../../auth/session-cookie";
import { GET, PATCH } from "./route";

const tokens = new CryptoSessionTokens();
const UNAUTHENTICATED = { errors: ["UNAUTHENTICATED"] };

let anaId: string;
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
function read(cookie: string | null = anaCookie) {
  return GET(
    new Request("http://localhost/api/account/alerts", {
      headers: cookie ? { Cookie: cookie } : {},
    }),
  );
}

function update(body: unknown, cookie: string | null = anaCookie) {
  return PATCH(
    new Request("http://localhost/api/account/alerts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

async function storedDays() {
  return (await prisma.user.findUniqueOrThrow({ where: { id: anaId } })).alertDaysBefore;
}

beforeEach(async () => {
  // Borrar los usuarios arrastra sus sesiones.
  await prisma.user.deleteMany();
  anaId = (await prisma.user.create({ data: { email: "ana@example.com", passwordHash: "h" } })).id;
  anaCookie = await openSession(anaId);
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("GET /api/account/alerts (RF-14)", () => {
  it("responds 200 with the default N and alerts off on Free (RN-09)", async () => {
    const response = await read();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ alertDaysBefore: 3, alertsEnabled: false });
  });

  it("responds with alerts on for a Pro user", async () => {
    await prisma.user.update({ where: { id: anaId }, data: { plan: "pro", alertDaysBefore: 7 } });

    expect(await (await read()).json()).toEqual({ alertDaysBefore: 7, alertsEnabled: true });
  });

  it("responds 401 without a session (RF-05)", async () => {
    const response = await read(null);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual(UNAUTHENTICATED);
  });
});

describe("PATCH /api/account/alerts (RF-14, RN-09)", () => {
  it("responds 200 with the new settings and stores N", async () => {
    const response = await update({ alertDaysBefore: 10 });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ alertDaysBefore: 10, alertsEnabled: false });
    expect(await storedDays()).toBe(10);
  });

  it.each([0, 31, 2.5])("responds 400 ALERT_DAYS_INVALID for %s and keeps N", async (days) => {
    const response = await update({ alertDaysBefore: days });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ errors: ["ALERT_DAYS_INVALID"] });
    expect(await storedDays()).toBe(3);
  });

  it.each([
    ["is not valid JSON", "{ not json"],
    ["is not an object", [5]],
    ["has no alertDaysBefore", {}],
    ["has a string alertDaysBefore", { alertDaysBefore: "5" }],
  ])("responds 400 INVALID_BODY when the body %s (RNF-04)", async (_case, body) => {
    const response = await update(body);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ errors: ["INVALID_BODY"] });
  });

  it("responds 401 without a session and keeps N (RF-05)", async () => {
    const response = await update({ alertDaysBefore: 10 }, null);

    expect(response.status).toBe(401);
    expect(await storedDays()).toBe(3);
  });
});
