export interface CheckoutRequest {
  /** Usuario autenticado; la pasarela lo devuelve en sus eventos para saber a quién aplicarlos. */
  userId: string;
}

export interface CheckoutSession {
  /** Página de pago de la pasarela a la que se redirige al usuario. */
  url: string;
}

/**
 * Lo que la pasarela de pago informa, ya traducido a términos de SubTrack. El adaptador
 * convierte sus eventos a este formato (RNF-07).
 */
export interface BillingEvent {
  type: "pro_activated" | "pro_deactivated";
  userId: string;
  /** Cuándo ocurrió en la pasarela; ordena los eventos aunque lleguen desordenados. */
  occurredAt: Date;
}

/** event null: un evento auténtico que SubTrack no usa. */
export type WebhookParseResult =
  | { ok: true; event: BillingEvent | null }
  | { ok: false; error: "INVALID_SIGNATURE" };

/**
 * RF-13 / RNF-07: la pasarela de pago detrás de una interfaz. La implementación real usa
 * Stripe en modo test; en los tests, un doble.
 */
export interface PaymentGateway {
  /** Crea una sesión de checkout para pasar a Pro. */
  createCheckout(request: CheckoutRequest): Promise<CheckoutSession>;
  /** Verifica la firma de un webhook y traduce su evento. */
  parseWebhook(payload: string, signature: string): WebhookParseResult;
}
