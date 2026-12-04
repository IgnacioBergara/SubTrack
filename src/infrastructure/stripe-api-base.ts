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
  if (!baseUrl) return {};

  const url = URL.canParse(baseUrl) ? new URL(baseUrl) : null;
  // El SDK solo cambia protocolo, host y puerto: una ruta se perdería sin aviso.
  if (!url || !isApiProtocol(url.protocol) || url.pathname !== "/") {
    throw new Error(
      `STRIPE_API_BASE_URL must be an http(s) origin without a path, got "${baseUrl}"`,
    );
  }

  const protocol = url.protocol === "http:" ? "http" : "https";
  return {
    protocol,
    host: url.hostname,
    port: url.port ? Number(url.port) : DEFAULT_PORTS[protocol],
  };
}

const DEFAULT_PORTS = { http: 80, https: 443 } as const;

function isApiProtocol(protocol: string): boolean {
  return protocol === "http:" || protocol === "https:";
}
