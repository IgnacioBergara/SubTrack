import Stripe from "stripe";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/infrastructure/prisma/client";
import { POST } from "./route";

/** El mismo secreto que el proyecto de integración pone en STRIPE_WEBHOOK_SECRET. */
const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET ?? "";
const stripe = new Stripe("sk_test_subtrack");
/** Instantes de Stripe, en segundos. */
const EARLIER = 1_796_119_200;
const LATER = EARLIER + 3_600;
const INVALID_SIGNATURE = { errors: ["INVALID_SIGNATURE"] };

let anaId: string;

function stripeEvent(type: string, object: object, created = EARLIER) {
  return JSON.stringify({
    id: `evt_${type}_${created}`,
    object: "event",
    type,
    created,
    data: { object },
  });
}

function paidCheckout(created = EARLIER, userId = anaId) {
  return stripeEvent(
    "checkout.session.completed",
    {
      object: "checkout.session",
      mode: "subscription",
      payment_status: "paid",
      client_reference_id: userId,
      subscription: "sub_ana",
    },
    created,
  );
}

function deletedSubscription(created = LATER) {
  return stripeEvent(
    "customer.subscription.deleted",
    { object: "subscription", metadata: { userId: anaId } },
    created,
  );
}

/** Manda el payload como lo haría Stripe: cuerpo crudo y header Stripe-Signature. */
function deliver(payload: string, signature?: string | null) {
  const header =
    signature === undefined
      ? stripe.webhooks.generateTestHeaderString({ payload, secret: WEBHOOK_SECRET })
      : signature;
  return POST(
    new Request("http://localhost/api/billing/webhook", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(header === null ? {} : { "Stripe-Signature": header }),
      },
      body: payload,
    }),
  );
}

async function anaGatewaySubscription() {
  return (await prisma.user.findUniqueOrThrow({ where: { id: anaId } })).gatewaySubscriptionId;
}

async function anaPlan() {
  return (await prisma.user.findUniqueOrThrow({ where: { id: anaId } })).plan;
}

beforeEach(async () => {
  await prisma.user.deleteMany();
  anaId = (await prisma.user.create({ data: { email: "ana@example.com", passwordHash: "h" } })).id;
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("POST /api/billing/webhook (RF-13)", () => {
  it("has a webhook secret configured for the tests", () => {
    expect(WEBHOOK_SECRET).toMatch(/^whsec_/);
  });

  it("responds 200 and activates Pro for a paid checkout", async () => {
    const response = await deliver(paidCheckout());

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ received: true });
    expect(await anaPlan()).toBe("pro");
  });

  it("remembers the Stripe subscription of a paid checkout and forgets it when deleted (RF-16)", async () => {
    await deliver(paidCheckout());
    expect(await anaGatewaySubscription()).toBe("sub_ana");

    await deliver(deletedSubscription());
    expect(await anaGatewaySubscription()).toBeNull();
  });

  it("responds 200 and deactivates Pro when the subscription is deleted", async () => {
    await deliver(paidCheckout());

    const response = await deliver(deletedSubscription());

    expect(response.status).toBe(200);
    expect(await anaPlan()).toBe("free");
  });

  it("is idempotent: a repeated or late event answers 200 and changes nothing", async () => {
    await deliver(paidCheckout(EARLIER));
    await deliver(deletedSubscription(LATER));

    const replay = await deliver(paidCheckout(EARLIER));

    expect(replay.status).toBe(200);
    expect(await anaPlan()).toBe("free");
  });

  it("responds 200 for an event SubTrack does not use, so Stripe does not retry it", async () => {
    const response = await deliver(stripeEvent("invoice.paid", { object: "invoice" }));

    expect(response.status).toBe(200);
    expect(await anaPlan()).toBe("free");
  });

  it("responds 200 for a user that no longer exists", async () => {
    const response = await deliver(paidCheckout(EARLIER, "user-deleted"));

    expect(response.status).toBe(200);
  });

  it("responds 400 for a signature made with another secret and changes nothing (RNF-04)", async () => {
    const payload = paidCheckout();
    const forged = stripe.webhooks.generateTestHeaderString({ payload, secret: "whsec_attacker" });

    const response = await deliver(payload, forged);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual(INVALID_SIGNATURE);
    expect(await anaPlan()).toBe("free");
  });

  it("responds 400 without a Stripe-Signature header", async () => {
    const response = await deliver(paidCheckout(), null);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual(INVALID_SIGNATURE);
    expect(await anaPlan()).toBe("free");
  });
});
