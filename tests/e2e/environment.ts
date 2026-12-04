/** Los E2E levantan la app en un puerto propio, para no chocar con `npm run dev`. */
export const E2E_PORT = 3100;
export const E2E_BASE_URL = `http://localhost:${E2E_PORT}`;

/** El doble de Stripe escucha al lado de la app (ADR 0012). */
export const FAKE_STRIPE_PORT = 3101;

/** Base de los E2E en un schema aparte de desarrollo y de integración; en CI llega por variable. */
export const E2E_DATABASE_URL =
  process.env.E2E_DATABASE_URL ??
  "postgresql://subtrack:subtrack@localhost:5432/subtrack?schema=e2e";

/** Valores de prueba de Stripe que comparten la app y el doble. No son credenciales. */
export const E2E_STRIPE = {
  secretKey: "sk_test_e2e_subtrack",
  webhookSecret: "whsec_e2e_subtrack",
  priceId: "price_e2e_pro",
};

/**
 * Variables de la app durante los E2E. Son valores de prueba, no credenciales.
 * Pisan a las de un `.env` local, porque Next no reemplaza variables ya definidas.
 */
export const E2E_SERVER_ENV: Record<string, string> = {
  DATABASE_URL: E2E_DATABASE_URL,
  APP_URL: E2E_BASE_URL,
  CRON_SECRET: "cron_e2e_subtrack",
  STRIPE_SECRET_KEY: E2E_STRIPE.secretKey,
  STRIPE_WEBHOOK_SECRET: E2E_STRIPE.webhookSecret,
  STRIPE_PRICE_ID: E2E_STRIPE.priceId,
  STRIPE_API_BASE_URL: `http://localhost:${FAKE_STRIPE_PORT}`,
};
