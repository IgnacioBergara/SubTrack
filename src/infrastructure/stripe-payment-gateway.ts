import type Stripe from "stripe";
import type {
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

  async createCheckout(request: CheckoutRequest): Promise<CheckoutSession> {
    // Pendiente (RF-13)
    void [this.stripe, this.config, request];
    throw new Error("Not implemented");
  }

  parseWebhook(payload: string, signature: string): WebhookParseResult {
    // Pendiente (RF-13)
    void [payload, signature];
    throw new Error("Not implemented");
  }
}
