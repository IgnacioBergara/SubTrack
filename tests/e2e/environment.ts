/** Los E2E levantan la app en un puerto propio, para no chocar con `npm run dev`. */
export const E2E_PORT = 3100;
export const E2E_BASE_URL = `http://localhost:${E2E_PORT}`;

/** Base de los E2E en un schema aparte de desarrollo y de integración; en CI llega por variable. */
export const E2E_DATABASE_URL =
  process.env.E2E_DATABASE_URL ??
  "postgresql://subtrack:subtrack@localhost:5432/subtrack?schema=e2e";

/**
 * Variables de la app durante los E2E. Son valores de prueba, no credenciales.
 * Pisan a las de un `.env` local, porque Next no reemplaza variables ya definidas.
 */
export const E2E_SERVER_ENV: Record<string, string> = {
  DATABASE_URL: E2E_DATABASE_URL,
  APP_URL: E2E_BASE_URL,
  CRON_SECRET: "cron_e2e_subtrack",
};
