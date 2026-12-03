import type {
  BillingEvent,
  CheckoutRequest,
  CheckoutSession,
  PaymentGateway,
  WebhookParseResult,
} from "../ports/payment-gateway";

/** Un BillingEvent tal como queda en JSON: el instante pasa a string (por cada variante). */
type SerializedBillingEvent = BillingEvent extends infer Event
  ? Event extends BillingEvent
    ? Omit<Event, "occurredAt"> & { occurredAt: string }
    : never
  : never;

/**
 * Doble de PaymentGateway: no sale a la red y recuerda cada pedido. Un webhook es válido
 * si viene con VALID_SIGNATURE; su payload es el BillingEvent en JSON, o "null".
 */
export class FakePaymentGateway implements PaymentGateway {
  static readonly VALID_SIGNATURE = "valid-signature";
  readonly requests: CheckoutRequest[] = [];
  /** RF-16: ids de las suscripciones canceladas, en orden. */
  readonly cancelledSubscriptions: string[] = [];
  /** RF-16: con true, cancelar falla como si la pasarela no respondiera. */
  failCancellations = false;

  async createCheckout(request: CheckoutRequest): Promise<CheckoutSession> {
    this.requests.push(request);
    return { url: `https://checkout.test/session-${this.requests.length}` };
  }

  parseWebhook(payload: string, signature: string): WebhookParseResult {
    if (signature !== FakePaymentGateway.VALID_SIGNATURE) {
      return { ok: false, error: "INVALID_SIGNATURE" };
    }
    const event = JSON.parse(payload) as SerializedBillingEvent | null;
    return {
      ok: true,
      event: event && { ...event, occurredAt: new Date(event.occurredAt) },
    };
  }

  async cancelSubscription(gatewaySubscriptionId: string): Promise<void> {
    if (this.failCancellations) throw new Error(`Cannot cancel ${gatewaySubscriptionId}`);
    this.cancelledSubscriptions.push(gatewaySubscriptionId);
  }
}
