export interface CheckoutRequest {
  /** Usuario autenticado; la pasarela lo devuelve en sus eventos para saber a quién aplicarlos. */
  userId: string;
}

export interface CheckoutSession {
  /** Página de pago de la pasarela a la que se redirige al usuario. */
  url: string;
}

/**
 * RF-13 / RNF-07: la pasarela de pago detrás de una interfaz. La implementación real usa
 * Stripe en modo test; en los tests, un doble.
 */
export interface PaymentGateway {
  /** Crea una sesión de checkout para pasar a Pro. */
  createCheckout(request: CheckoutRequest): Promise<CheckoutSession>;
}
