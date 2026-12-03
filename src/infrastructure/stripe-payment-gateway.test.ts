import Stripe from "stripe";
import { beforeEach, describe, expect, it } from "vitest";
import { StripePaymentGateway } from "./stripe-payment-gateway";

const WEBHOOK_SECRET = "whsec_test_subtrack";
const CONFIG = {
  webhookSecret: WEBHOOK_SECRET,
  priceId: "price_pro_test",
  appUrl: "http://localhost:3000",
};
/** 2026-12-01T10:00:00Z: Stripe manda los instantes en segundos. */
const CREATED = 1_796_119_200;

interface SentRequest {
  method: string | undefined;
  url: string;
  body: URLSearchParams;
}

/**
 * Stripe con un fetch falso: nada sale a la red. Cada pedido queda en `sent`
 * y todos reciben `response` como cuerpo, con el código `status`.
 */
function stripeAnswering(response: object, sent: SentRequest[], status = 200): Stripe {
  const fakeFetch: typeof fetch = async (input, init) => {
    sent.push({
      method: init?.method,
      url: String(input),
      body: new URLSearchParams(String(init?.body ?? "")),
    });
    return new Response(JSON.stringify(response), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  };
  return new Stripe("sk_test_subtrack", {
    httpClient: Stripe.createFetchHttpClient(fakeFetch),
    maxNetworkRetries: 0,
  });
}

describe("StripePaymentGateway (RF-13)", () => {
  describe("createCheckout", () => {
    let sent: SentRequest[];
    let gateway: StripePaymentGateway;

    function gatewayAnswering(session: object) {
      return new StripePaymentGateway(stripeAnswering(session, sent), CONFIG);
    }

    beforeEach(() => {
      sent = [];
      gateway = gatewayAnswering({
        id: "cs_test_1",
        object: "checkout.session",
        url: "https://checkout.stripe.com/c/pay/cs_test_1",
      });
    });

    it("returns the URL of the Checkout Session", async () => {
      expect(await gateway.createCheckout({ userId: "user-ana" })).toEqual({
        url: "https://checkout.stripe.com/c/pay/cs_test_1",
      });
    });

    it("creates a subscription checkout for the Pro price", async () => {
      await gateway.createCheckout({ userId: "user-ana" });

      expect(sent).toHaveLength(1);
      expect(sent[0]?.method).toBe("POST");
      expect(sent[0]?.url).toContain("/v1/checkout/sessions");
      expect(Object.fromEntries(sent[0]?.body ?? [])).toMatchObject({
        mode: "subscription",
        "line_items[0][price]": "price_pro_test",
        "line_items[0][quantity]": "1",
      });
    });

    it("links the checkout and the subscription to the user", async () => {
      await gateway.createCheckout({ userId: "user-ana" });

      expect(Object.fromEntries(sent[0]?.body ?? [])).toMatchObject({
        client_reference_id: "user-ana",
        "subscription_data[metadata][userId]": "user-ana",
      });
    });

    it("sends the user back to the app after paying or cancelling", async () => {
      await gateway.createCheckout({ userId: "user-ana" });

      expect(Object.fromEntries(sent[0]?.body ?? [])).toMatchObject({
        success_url: "http://localhost:3000/billing?checkout=success",
        cancel_url: "http://localhost:3000/billing?checkout=cancelled",
      });
    });

    it("throws when Stripe returns a session without a URL", async () => {
      const broken = gatewayAnswering({ id: "cs_test_2", object: "checkout.session", url: null });

      await expect(broken.createCheckout({ userId: "user-ana" })).rejects.toThrow();
    });
  });

  describe("cancelSubscription (RF-16)", () => {
    let sent: SentRequest[];

    function gatewayAnswering(response: object, status = 200) {
      return new StripePaymentGateway(stripeAnswering(response, sent, status), CONFIG);
    }

    /** Cuerpo de error con la forma de la API de Stripe. */
    function stripeError(type: string, code?: string) {
      return { error: { type, code, message: "Stripe test error" } };
    }

    beforeEach(() => {
      sent = [];
    });

    it("cancels the subscription right away", async () => {
      const gateway = gatewayAnswering({
        id: "sub_test_1",
        object: "subscription",
        status: "canceled",
      });

      await gateway.cancelSubscription("sub_test_1");

      expect(sent).toHaveLength(1);
      expect(sent[0]?.method).toBe("DELETE");
      expect(sent[0]?.url).toContain("/v1/subscriptions/sub_test_1");
    });

    it("does nothing when Stripe no longer has the subscription", async () => {
      const gateway = gatewayAnswering(
        stripeError("invalid_request_error", "resource_missing"),
        404,
      );

      await expect(gateway.cancelSubscription("sub_gone")).resolves.toBeUndefined();
    });

    it("throws on any other Stripe error", async () => {
      const gateway = gatewayAnswering(stripeError("api_error"), 500);

      await expect(gateway.cancelSubscription("sub_test_1")).rejects.toThrow();
    });
  });

  describe("parseWebhook", () => {
    const stripe = stripeAnswering({}, []);
    const gateway = new StripePaymentGateway(stripe, CONFIG);

    function event(type: string, object: object) {
      return { id: "evt_test_1", object: "event", type, created: CREATED, data: { object } };
    }

    function signed(body: object, secret = WEBHOOK_SECRET) {
      const payload = JSON.stringify(body);
      return { payload, signature: stripe.webhooks.generateTestHeaderString({ payload, secret }) };
    }

    function parse(body: object) {
      const { payload, signature } = signed(body);
      return gateway.parseWebhook(payload, signature);
    }

    const completedCheckout = {
      object: "checkout.session",
      mode: "subscription",
      payment_status: "paid",
      client_reference_id: "user-ana",
      subscription: "sub_test_1",
    };

    it("turns a paid checkout into pro_activated for its user", () => {
      expect(parse(event("checkout.session.completed", completedCheckout))).toEqual({
        ok: true,
        event: {
          type: "pro_activated",
          userId: "user-ana",
          occurredAt: new Date(CREATED * 1000),
          gatewaySubscriptionId: "sub_test_1",
        },
      });
    });

    it("keeps the gateway subscription empty when the checkout has none (RF-16)", () => {
      const checkout = { ...completedCheckout, subscription: null };

      expect(parse(event("checkout.session.completed", checkout))).toMatchObject({
        event: { type: "pro_activated", gatewaySubscriptionId: null },
      });
    });

    it("turns a deleted subscription into pro_deactivated for its user", () => {
      const subscription = { object: "subscription", metadata: { userId: "user-ana" } };

      expect(parse(event("customer.subscription.deleted", subscription))).toEqual({
        ok: true,
        event: {
          type: "pro_deactivated",
          userId: "user-ana",
          occurredAt: new Date(CREATED * 1000),
        },
      });
    });

    it.each([
      ["a checkout whose payment is still pending", { payment_status: "unpaid" }],
      ["a checkout without a user", { client_reference_id: null }],
    ])("ignores %s", (_case, overrides) => {
      const checkout = { ...completedCheckout, ...overrides };

      expect(parse(event("checkout.session.completed", checkout))).toEqual({
        ok: true,
        event: null,
      });
    });

    it("ignores a deleted subscription without a user", () => {
      const subscription = { object: "subscription", metadata: {} };

      expect(parse(event("customer.subscription.deleted", subscription))).toEqual({
        ok: true,
        event: null,
      });
    });

    it("ignores event types SubTrack does not use", () => {
      expect(parse(event("invoice.paid", { object: "invoice" }))).toEqual({
        ok: true,
        event: null,
      });
    });

    it("rejects a payload signed with another secret", () => {
      const { payload, signature } = signed(
        event("checkout.session.completed", completedCheckout),
        "whsec_someone_else",
      );

      expect(gateway.parseWebhook(payload, signature)).toEqual({
        ok: false,
        error: "INVALID_SIGNATURE",
      });
    });

    it("rejects a payload changed after it was signed", () => {
      const { signature } = signed(event("checkout.session.completed", completedCheckout));
      const tampered = JSON.stringify(
        event("checkout.session.completed", { ...completedCheckout, client_reference_id: "x" }),
      );

      expect(gateway.parseWebhook(tampered, signature)).toEqual({
        ok: false,
        error: "INVALID_SIGNATURE",
      });
    });
  });
});
