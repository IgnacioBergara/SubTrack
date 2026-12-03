import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { CryptoSessionTokens } from "@/infrastructure/crypto-session-tokens";
import { prisma } from "@/infrastructure/prisma/client";
import { SESSION_COOKIE } from "../../auth/session-cookie";
import { DELETE, PATCH } from "./route";

const tokens = new CryptoSessionTokens();
const NOT_FOUND = { errors: ["NOT_FOUND"] };

let anaId: string;
let anaCookie: string;
let beaCookie: string;
let streamingId: string;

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
function rename(id: string, body: unknown, cookie: string | null = anaCookie) {
  return PATCH(
    new Request(`http://localhost/api/categories/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    contextFor(id),
  );
}

function remove(id: string, cookie: string | null = anaCookie) {
  return DELETE(
    new Request(`http://localhost/api/categories/${id}`, {
      method: "DELETE",
      headers: cookie ? { Cookie: cookie } : {},
    }),
    contextFor(id),
  );
}

async function stored() {
  return prisma.category.findUnique({ where: { id: streamingId } });
}

beforeEach(async () => {
  // Borrar los usuarios arrastra sus sesiones, suscripciones y categorías.
  await prisma.user.deleteMany();
  // Las categorías son del plan Pro (RF-12): Ana es Pro salvo en los tests del plan Free.
  anaId = (
    await prisma.user.create({ data: { email: "ana@example.com", passwordHash: "h", plan: "pro" } })
  ).id;
  const bea = await prisma.user.create({ data: { email: "bea@example.com", passwordHash: "h" } });
  anaCookie = await openSession(anaId);
  beaCookie = await openSession(bea.id);
  streamingId = (
    await prisma.category.create({
      data: { userId: anaId, name: "Streaming", nameKey: "streaming" },
    })
  ).id;
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("PATCH /api/categories/:id (RF-10)", () => {
  it("responds 200 with the renamed category", async () => {
    const response = await rename(streamingId, { name: " Video y TV " });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ category: { id: streamingId, name: "Video y TV" } });
    expect(await stored()).toMatchObject({ name: "Video y TV", nameKey: "video y tv" });
  });

  it("responds 409 NAME_TAKEN for the name of another of the user's categories", async () => {
    await prisma.category.create({
      data: { userId: anaId, name: "Software", nameKey: "software" },
    });

    const response = await rename(streamingId, { name: "software" });

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ errors: ["NAME_TAKEN"] });
    expect(await stored()).toMatchObject({ name: "Streaming" });
  });

  it.each([
    ["an empty name", { name: "" }, "NAME_REQUIRED"],
    ["a body without a name", {}, "INVALID_BODY"],
    ["a non-string name", { name: null }, "INVALID_BODY"],
  ])("responds 400 for %s", async (_case, body, error) => {
    const response = await rename(streamingId, body);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ errors: [error] });
  });

  it("responds 404 for another user's category and keeps its name (RN-08, RNF-05)", async () => {
    const response = await rename(streamingId, { name: "Hijacked" }, beaCookie);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual(NOT_FOUND);
    expect(await stored()).toMatchObject({ name: "Streaming" });
  });

  it("responds the same 404 for an id that does not exist", async () => {
    const response = await rename("missing-id", { name: "Ghost" });

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual(NOT_FOUND);
  });

  it("responds 401 without a session (RF-05)", async () => {
    const response = await rename(streamingId, { name: "Anonymous" }, null);

    expect(response.status).toBe(401);
  });
});

describe("categories on the Free plan (RF-12)", () => {
  beforeEach(async () => {
    await prisma.user.update({ where: { id: anaId }, data: { plan: "free" } });
  });

  it("PATCH responds 403 CATEGORIES_REQUIRE_PRO and keeps the name", async () => {
    const response = await rename(streamingId, { name: "Video y TV" });

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      errors: ["CATEGORIES_REQUIRE_PRO"],
      upgrade: { plan: "pro", message: expect.stringMatching(/categorías.*Pro/s) },
    });
    expect(await stored()).toMatchObject({ name: "Streaming" });
  });

  it("DELETE still responds 204, so a downgraded user can clean up", async () => {
    const response = await remove(streamingId);

    expect(response.status).toBe(204);
    expect(await stored()).toBeNull();
  });
});

describe("DELETE /api/categories/:id (RF-10)", () => {
  it("responds 204 and deletes a category no subscription uses", async () => {
    const response = await remove(streamingId);

    expect(response.status).toBe(204);
    expect(await stored()).toBeNull();
  });

  it("responds 409 CATEGORY_IN_USE and keeps a category a subscription uses", async () => {
    await prisma.subscription.create({
      data: {
        userId: anaId,
        categoryId: streamingId,
        name: "Netflix",
        amountCents: 1_099,
        currency: "USD",
        cycle: "monthly",
        startDate: new Date("2026-01-15T00:00:00.000Z"),
      },
    });

    const response = await remove(streamingId);

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ errors: ["CATEGORY_IN_USE"] });
    expect(await stored()).not.toBeNull();
  });

  it("responds 404 for another user's category and keeps it (RN-08, RNF-05)", async () => {
    const response = await remove(streamingId, beaCookie);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual(NOT_FOUND);
    expect(await stored()).not.toBeNull();
  });

  it("responds 401 without a session and keeps the category (RF-05)", async () => {
    const response = await remove(streamingId, null);

    expect(response.status).toBe(401);
    expect(await stored()).not.toBeNull();
  });
});
