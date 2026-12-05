import { spawnSync } from "node:child_process";

/**
 * Aplica las migraciones pendientes antes del build de producción (ADR 0013).
 * Con un Postgres detrás de un pooler (PgBouncer, el pooler de Neon), las migraciones
 * tienen que ir por la conexión directa: si está, se usa DIRECT_DATABASE_URL.
 */
const url = process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL;
if (!url) {
  console.error("Missing DATABASE_URL (or DIRECT_DATABASE_URL) to apply the migrations");
  process.exit(1);
}

const result = spawnSync("npx", ["prisma", "migrate", "deploy"], {
  stdio: "inherit",
  // En Windows, npx es un .cmd y solo se encuentra a través de la shell.
  shell: process.platform === "win32",
  env: { ...process.env, DATABASE_URL: url },
});
process.exit(result.status ?? 1);
