import type { CheckoutRequest, CheckoutSession, PaymentGateway } from "../ports/payment-gateway";

/** Doble de PaymentGateway: no sale a la red y recuerda cada pedido. */
export class FakePaymentGateway implements PaymentGateway {
  readonly requests: CheckoutRequest[] = [];

  async createCheckout(request: CheckoutRequest): Promise<CheckoutSession> {
    this.requests.push(request);
    return { url: `https://checkout.test/session-${this.requests.length}` };
  }
}
