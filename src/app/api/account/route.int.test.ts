import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BcryptPasswordHasher } from "@/infrastructure/bcrypt-password-hasher";
import { CryptoSessionTokens } from "@/infrastructure/crypto-session-tokens";
import { prisma } from "@/infrastructure/prisma/client";
import { clearedSessionCookie, SESSION_COOKIE } from "../auth/session-cookie";
import { DELETE } from "./route";

const tokens = new CryptoSessionTokens();
const PASSWORD = "s3cret-pass";
const UNAUTHENTICATED = { errors: ["UNAUTHENTICATED"] };
const INVALID_BODY = { errors: ["INVALID_BODY"] };

let anaId: string;
let anaCookie: string;
/** Pedidos que le llegarían a Stripe; ninguno sale a la red. */
let stripeRequests: { method: string | undefined; url: string }[];
/** Código con el que responde el Stripe falso. */
let stripeStatus: number;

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
function deleteAccount(body: unknown, cookie: string | null = anaCookie) {
  return DELETE(
    new Request("http://localhost/api/account", {
      method: "DELETE",
      headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

function anaExists(): Promise<boolean> {
  return prisma.user.count({ where: { id: anaId } }).then(Boolean);
}

async function makeAnaPro() {
  await prisma.user.update({
    where: { id: anaId },
    data: { plan: "pro", gatewaySubscriptionId: "sub_ana" },
  });
}

beforeEach(async () => {
  // Borrar los usuarios arrastra sus sesiones.
  await prisma.user.deleteMany();
  const passwordHash = await new BcryptPasswordHasher(4).hash(PASSWORD);
  anaId = (await prisma.user.create({ data: { email: "ana@example.com", passwordHash } })).id;
  anaCookie = await openSession(anaId);

  // Stripe usa fetch: se reemplaza por uno que responde como la API de suscripciones.
  stripeRequests = [];
  stripeStatus = 200;
  vi.stubGlobal("fetch", async (input: unknown, init?: RequestInit) => {
    stripeRequests.push({ method: init?.method, url: String(input) });
    const body =
      stripeStatus === 200
        ? { id: "sub_ana", object: "subscription", status: "canceled" }
        : { error: { type: "api_error", message: "Stripe is down" } };
    return new Response(JSON.stringify(body), {
      status: stripeStatus,
      headers: { "Content-Type": "application/json" },
    });
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("DELETE /api/account (RF-16)", () => {
  it("responds 204, deletes the account and clears the session cookie", async () => {
    const response = await deleteAccount({ password: PASSWORD });

    expect(response.status).toBe(204);
    expect(response.headers.get("set-cookie")).toBe(clearedSessionCookie());
    expect(await anaExists()).toBe(false);
  });

  it("deletes the account's data and ends its sessions", async () => {
    await prisma.subscription.create({
      data: {
        userId: anaId,
        name: "Netflix",
        amountCents: 1099,
        currency: "USD",
        cycle: "monthly",
        startDate: new Date("2026-01-15"),
      },
    });

    await deleteAccount({ password: PASSWORD });

    expect(await prisma.subscription.count({ where: { userId: anaId } })).toBe(0);
    expect(await prisma.session.count({ where: { userId: anaId } })).toBe(0);
  });

  it("does not call Stripe for a Free account", async () => {
    await deleteAccount({ password: PASSWORD });

    expect(stripeRequests).toEqual([]);
  });

  it("cancels the Pro subscription at Stripe", async () => {
    await makeAnaPro();

    expect((await deleteAccount({ password: PASSWORD })).status).toBe(204);

    expect(stripeRequests).toHaveLength(1);
    expect(stripeRequests[0]?.method).toBe("DELETE");
    expect(stripeRequests[0]?.url).toContain("/v1/subscriptions/sub_ana");
  });

  it("keeps the account when Stripe cannot cancel the subscription", async () => {
    await makeAnaPro();
    stripeStatus = 500;

    await expect(deleteAccount({ password: PASSWORD })).rejects.toThrow();

    expect(await anaExists()).toBe(true);
  });

  it("leaves other users untouched", async () => {
    const beto = await prisma.user.create({
      data: { email: "beto@example.com", passwordHash: "h" },
    });

    await deleteAccount({ password: PASSWORD });

    expect(await prisma.user.count({ where: { id: beto.id } })).toBe(1);
  });

  it("responds 403 INVALID_PASSWORD and keeps the account", async () => {
    const response = await deleteAccount({ password: "not-my-pass" });

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ errors: ["INVALID_PASSWORD"] });
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(await anaExists()).toBe(true);
  });

  it.each<{ input: string; body: unknown }>([
    { input: "no password", body: {} },
    { input: "a password that is not text", body: { password: 1234 } },
    { input: "a body that is not an object", body: ["s3cret-pass"] },
    { input: "malformed JSON", body: "{" },
  ])("responds 400 INVALID_BODY for $input", async ({ body }) => {
    const response = await deleteAccount(body);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual(INVALID_BODY);
    expect(await anaExists()).toBe(true);
  });

  it("responds 401 without a session", async () => {
    const response = await deleteAccount({ password: PASSWORD }, null);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual(UNAUTHENTICATED);
    expect(await anaExists()).toBe(true);
  });
});
