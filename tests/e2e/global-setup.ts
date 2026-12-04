import { execSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import { E2E_DATABASE_URL } from "./environment";

/**
 * Antes de los E2E aplica las migraciones al schema de E2E y lo vacía. Cada test usa
 * emails propios, así que no hace falta limpiar entre tests.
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
}
