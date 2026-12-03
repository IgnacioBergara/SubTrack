import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addDays, toIsoDate } from "@/domain/calendar-date";
import { prisma } from "@/infrastructure/prisma/client";
import { POST } from "./route";

/** El mismo valor que vitest.config.ts pone en CRON_SECRET para los tests de integración. */
const CRON_SECRET = "cron_test_subtrack";
const UNAUTHORIZED = { errors: ["UNAUTHORIZED"] };

/** `null` = sin header Authorization. */
function run(authorization: string | null = `Bearer ${CRON_SECRET}`) {
  return POST(
    new Request("http://localhost/api/jobs/renewal-alerts", {
      method: "POST",
      headers: authorization ? { Authorization: authorization } : {},
    }),
  );
}

let logged: string[];

beforeEach(async () => {
  // Borrar los usuarios arrastra sus suscripciones y los avisos.
  await prisma.user.deleteMany();

  // El proceso usa el reloj real: con un inicio dentro de 2 días, la próxima renovación es
  // ese inicio y cae dentro del N por defecto, sea cual sea el día en que corre el test.
  const inTwoDays = addDays(toIsoDate(new Date()), 2);
  const ana = await prisma.user.create({
    data: { email: "ana@example.com", passwordHash: "h", plan: "pro" },
  });
  await prisma.subscription.create({
    data: {
      userId: ana.id,
      name: "Netflix",
      amountCents: 1_099,
      currency: "USD",
      cycle: "monthly",
      startDate: new Date(`${inTwoDays}T00:00:00.000Z`),
    },
  });

  // El adaptador de mail escribe en el log: se captura para verificar el envío sin ensuciar
  // la salida de los tests.
  logged = [];
  vi.spyOn(console, "info").mockImplementation((line: string) => {
    logged.push(line);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("POST /api/jobs/renewal-alerts (RF-14)", () => {
  it("responds 200 with the alerts sent and records them", async () => {
    const response = await run();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ sent: 1, failed: 0 });
    expect(await prisma.renewalAlert.count()).toBe(1);
    expect(logged).toEqual([
      expect.stringContaining("to=ana@example.com subject=Netflix se renueva"),
    ]);
  });

  it("sends nothing new when it runs twice the same day (RN-09)", async () => {
    await run();

    const response = await run();

    expect(await response.json()).toEqual({ sent: 0, failed: 0 });
    expect(logged).toHaveLength(1);
  });

  it.each([
    ["there is no Authorization header", null],
    ["the secret is wrong", "Bearer not-the-secret"],
    ["the secret is not a Bearer token", CRON_SECRET],
    ["the secret is longer than the real one", `Bearer ${CRON_SECRET}x`],
  ])("responds 401 and sends nothing when %s", async (_case, authorization) => {
    const response = await run(authorization);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual(UNAUTHORIZED);
    expect(await prisma.renewalAlert.count()).toBe(0);
    expect(logged).toEqual([]);
  });
});
