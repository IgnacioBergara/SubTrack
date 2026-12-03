import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { CryptoSessionTokens } from "@/infrastructure/crypto-session-tokens";
import { prisma } from "@/infrastructure/prisma/client";
import { SESSION_COOKIE } from "../auth/session-cookie";
import { GET, POST } from "./route";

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
function list(cookie: string | null = anaCookie) {
  return GET(
    new Request("http://localhost/api/categories", { headers: cookie ? { Cookie: cookie } : {} }),
  );
}

function create(body: unknown, cookie: string | null = anaCookie) {
  return POST(
    new Request("http://localhost/api/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

async function seed(userId: string, name: string) {
  await prisma.category.create({ data: { userId, name, nameKey: name.toLowerCase() } });
}

beforeEach(async () => {
  // Borrar los usuarios arrastra sus sesiones, suscripciones y categorías.
  await prisma.user.deleteMany();
  // Las categorías son del plan Pro (RF-12): Ana es Pro salvo en los tests del plan Free.
  anaId = (
    await prisma.user.create({ data: { email: "ana@example.com", passwordHash: "h", plan: "pro" } })
  ).id;
  beaId = (await prisma.user.create({ data: { email: "bea@example.com", passwordHash: "h" } })).id;
  anaCookie = await openSession(anaId);
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("GET /api/categories (RF-10)", () => {
  it("responds 200 with the user's categories sorted by name, without other users' (RNF-05)", async () => {
    await seed(anaId, "Software");
    await seed(anaId, "Música");
    await seed(beaId, "Gym");

    const response = await list();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      categories: [
        { id: expect.any(String), name: "Música" },
        { id: expect.any(String), name: "Software" },
      ],
    });
  });

  it("responds 401 without a session (RF-05)", async () => {
    const response = await list(null);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual(UNAUTHENTICATED);
  });
});

describe("POST /api/categories (RF-10)", () => {
  it("responds 201 with the category and its normalized name", async () => {
    const response = await create({ name: "  Casa  y hogar " });

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      category: { id: expect.any(String), name: "Casa y hogar" },
    });
    expect(await prisma.category.findFirstOrThrow()).toMatchObject({
      userId: anaId,
      name: "Casa y hogar",
      nameKey: "casa y hogar",
    });
  });

  it("ignores a userId sent in the body (RN-08)", async () => {
    await create({ name: "Streaming", userId: beaId });

    expect(await prisma.category.findFirstOrThrow()).toMatchObject({ userId: anaId });
  });

  it("responds 409 NAME_TAKEN for a name the user already has, ignoring casing", async () => {
    await seed(anaId, "Streaming");

    const response = await create({ name: "STREAMING" });

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ errors: ["NAME_TAKEN"] });
  });

  it.each([
    ["an empty name", { name: " " }, "NAME_REQUIRED"],
    ["a name that is too long", { name: "a".repeat(41) }, "NAME_TOO_LONG"],
    ["a body that is not valid JSON", "{ not json", "INVALID_BODY"],
    ["a body without a name", {}, "INVALID_BODY"],
    ["a non-string name", { name: 42 }, "INVALID_BODY"],
  ])("responds 400 for %s and stores nothing", async (_case, body, error) => {
    const response = await create(body);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ errors: [error] });
    expect(await prisma.category.count()).toBe(0);
  });

  it("responds 401 without a session and stores nothing (RF-05)", async () => {
    const response = await create({ name: "Streaming" }, null);

    expect(response.status).toBe(401);
    expect(await prisma.category.count()).toBe(0);
  });
});

describe("POST /api/categories on the Free plan (RF-12)", () => {
  beforeEach(async () => {
    await prisma.user.update({ where: { id: anaId }, data: { plan: "free" } });
  });

  it("responds 403 CATEGORIES_REQUIRE_PRO with the upgrade info and stores nothing", async () => {
    const response = await create({ name: "Streaming" });

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      errors: ["CATEGORIES_REQUIRE_PRO"],
      upgrade: { plan: "pro", message: expect.stringMatching(/categorías.*Pro/s) },
    });
    expect(await prisma.category.count()).toBe(0);
  });
});
