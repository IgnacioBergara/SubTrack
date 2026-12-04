/** Dónde está la API de Stripe, en el formato de opciones del SDK. */
export interface StripeApiOptions {
  protocol?: "http" | "https";
  host?: string;
  port?: number;
}

/**
 * RF-13: con `STRIPE_API_BASE_URL` el SDK habla con un doble de Stripe (los E2E levantan
 * uno local); sin ella, con la API real. Una URL que no sirve es un error de configuración.
 */
export function stripeApiOptions(baseUrl: string | undefined): StripeApiOptions {
  // Pendiente (RF-13)
  void baseUrl;
  throw new Error("Not implemented");
}
