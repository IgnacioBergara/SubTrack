import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CryptoSessionTokens } from "@/infrastructure/crypto-session-tokens";
import { prisma } from "@/infrastructure/prisma/client";
import { SESSION_COOKIE } from "../../auth/session-cookie";
import { POST } from "./route";

const tokens = new CryptoSessionTokens();
const CHECKOUT_URL = "https://checkout.stripe.com/c/pay/cs_test_route";

let anaId: string;
let anaCookie: string;
/** Cuerpos de los pedidos que le llegarían a Stripe; ninguno sale a la red. */
let stripeRequests: URLSearchParams[];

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
function checkout(cookie: string | null = anaCookie) {
  return POST(
    new Request("http://localhost/api/billing/checkout", {
      method: "POST",
      headers: cookie ? { Cookie: cookie } : {},
    }),
  );
}

beforeEach(async () => {
  await prisma.user.deleteMany();
  anaId = (await prisma.user.create({ data: { email: "ana@example.com", passwordHash: "h" } })).id;
  anaCookie = await openSession(anaId);

  // Stripe usa fetch: se reemplaza por uno que responde como la API de Checkout.
  stripeRequests = [];
  vi.stubGlobal("fetch", async (_input: unknown, init?: RequestInit) => {
    stripeRequests.push(new URLSearchParams(String(init?.body ?? "")));
    return new Response(
      JSON.stringify({ id: "cs_test_route", object: "checkout.session", url: CHECKOUT_URL }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("POST /api/billing/checkout (RF-13)", () => {
  it("responds 200 with the Stripe checkout page for a Free user", async () => {
    const response = await checkout();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ url: CHECKOUT_URL });
  });

  it("links the checkout to the user of the session (RN-08)", async () => {
    await checkout();

    expect(stripeRequests).toHaveLength(1);
    expect(stripeRequests[0]?.get("client_reference_id")).toBe(anaId);
  });

  it("responds 409 ALREADY_PRO for a Pro user without calling Stripe", async () => {
    await prisma.user.update({ where: { id: anaId }, data: { plan: "pro" } });

    const response = await checkout();

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ errors: ["ALREADY_PRO"] });
    expect(stripeRequests).toEqual([]);
  });

  it("responds 401 without a session and does not call Stripe (RF-05)", async () => {
    const response = await checkout(null);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ errors: ["UNAUTHENTICATED"] });
    expect(stripeRequests).toEqual([]);
  });
});
