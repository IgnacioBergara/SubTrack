import { execSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import { E2E_BASE_URL, E2E_DATABASE_URL, E2E_STRIPE, FAKE_STRIPE_PORT } from "./environment";
import { startFakeStripe } from "./fake-stripe";

/**
 * Antes de los E2E aplica las migraciones al schema de E2E, lo vacía y levanta el doble
 * de Stripe. Cada test usa emails propios, así que no hace falta limpiar entre tests.
 * Devuelve el teardown que apaga el doble al terminar.
 */
export default async function setup() {
  execSync("npx prisma migrate deploy", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: E2E_DATABASE_URL },
  });

  const prisma = new PrismaClient({ datasourceUrl: E2E_DATABASE_URL });
  try {
    // Borrar los usuarios arrastra todo lo demás.
    await prisma.user.deleteMany();
  } finally {
    await prisma.$disconnect();
  }

  const fakeStripe = await startFakeStripe({
    port: FAKE_STRIPE_PORT,
    secretKey: E2E_STRIPE.secretKey,
    webhookSecret: E2E_STRIPE.webhookSecret,
    webhookUrl: `${E2E_BASE_URL}/api/billing/webhook`,
  });
  return () => new Promise<void>((resolve) => fakeStripe.close(() => resolve()));
}
