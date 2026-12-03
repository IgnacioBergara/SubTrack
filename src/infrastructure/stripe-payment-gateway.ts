import type Stripe from "stripe";
import type {
  BillingEvent,
  CheckoutRequest,
  CheckoutSession,
  PaymentGateway,
  WebhookParseResult,
} from "@/application/ports/payment-gateway";

export interface StripeGatewayConfig {
  /** Secreto del endpoint de webhook (whsec_...); viene de una variable de entorno. */
  webhookSecret: string;
  /** Precio recurrente del plan Pro en Stripe (price_...). */
  priceId: string;
  /** URL pública de la app, para volver del checkout. */
  appUrl: string;
}

/** PaymentGateway sobre Stripe (modo test). Solo este archivo conoce a Stripe (RNF-07). */
export class StripePaymentGateway implements PaymentGateway {
  constructor(
    private readonly stripe: Stripe,
    private readonly config: StripeGatewayConfig,
  ) {}

  async createCheckout({ userId }: CheckoutRequest): Promise<CheckoutSession> {
    const { appUrl, priceId } = this.config;
    const session = await this.stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      // El checkout trae el usuario en client_reference_id; la suscripción, en su metadata.
      // Así los dos eventos que se escuchan saben a quién aplicarse.
      client_reference_id: userId,
      subscription_data: { metadata: { userId } },
      success_url: `${appUrl}/billing?checkout=success`,
      cancel_url: `${appUrl}/billing?checkout=cancelled`,
    });
    if (!session.url)
      throw new Error(`Stripe returned checkout session ${session.id} without a URL`);
    return { url: session.url };
  }

  parseWebhook(payload: string, signature: string): WebhookParseResult {
    let event: Stripe.Event;
    try {
      event = this.stripe.webhooks.constructEvent(payload, signature, this.config.webhookSecret);
    } catch (error) {
      if (error instanceof this.stripe.errors.StripeSignatureVerificationError) {
        return { ok: false, error: "INVALID_SIGNATURE" };
      }
      throw error;
    }
    return { ok: true, event: toBillingEvent(event) };
  }

  async cancelSubscription(gatewaySubscriptionId: string): Promise<void> {
    try {
      await this.stripe.subscriptions.cancel(gatewaySubscriptionId);
    } catch (error) {
      // Ya no existe en Stripe: no queda nada que cobrar, que es lo que se buscaba.
      if (error instanceof this.stripe.errors.StripeError && error.code === "resource_missing") {
        return;
      }
      throw error;
    }
  }
}

/**
 * Solo dos eventos cambian el plan. Stripe informa los instantes en segundos, así que
 * escuchar también created/updated de la suscripción podría dar empates en el mismo segundo.
 */
function toBillingEvent(event: Stripe.Event): BillingEvent | null {
  const occurredAt = new Date(event.created * 1000);

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object;
      // Con medios de pago asincrónicos el checkout se completa antes de cobrar.
      if (session.payment_status === "unpaid" || !session.client_reference_id) return null;
      return {
        type: "pro_activated",
        userId: session.client_reference_id,
        occurredAt,
        // En el webhook llega como id; expandido sería el objeto. Sin suscripción, null.
        gatewaySubscriptionId:
          typeof session.subscription === "string"
            ? session.subscription
            : (session.subscription?.id ?? null),
      };
    }
    case "customer.subscription.deleted": {
      const userId = event.data.object.metadata.userId;
      return userId ? { type: "pro_deactivated", userId, occurredAt } : null;
    }
    default:
      return null;
  }
}
