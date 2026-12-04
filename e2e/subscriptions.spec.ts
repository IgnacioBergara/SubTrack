import { expect, type Page, test } from "@playwright/test";
import { formatDate } from "../src/app/_ui/format";
import { toIsoDate } from "../src/domain/calendar-date";
import { nextRenewal } from "../src/domain/next-renewal";
import { createSubscriptionByApi, loginAsNewUser } from "./support";

/** "Hoy" igual que la app: fecha de calendario en UTC (RNF-08). */
const TODAY = toIsoDate(new Date());

function subscriptionsTable(page: Page) {
  return page.getByRole("table", { name: "Tus suscripciones" });
}

function formAlert(page: Page) {
  return page.getByRole("main").getByRole("alert");
}

async function fillNewSubscription(
  page: Page,
  {
    name,
    amount,
    cycle,
    currency = "USD",
  }: { name: string; amount: string; cycle: string; currency?: string },
) {
  const form = page.getByRole("region", { name: "Nueva suscripción" });
  await form.getByLabel("Nombre").fill(name);
  await form.getByLabel("Importe").fill(amount);
  await form.getByLabel("Moneda").fill(currency);
  await form.getByLabel("Ciclo").selectOption({ label: cycle });
  await form.getByLabel("Fecha de inicio").fill(TODAY);
  await form.getByRole("button", { name: "Agregar" }).click();
}

test.describe("subscriptions page (RF-06, RF-07, RF-11)", () => {
  test.beforeEach(async ({ page }) => {
    await loginAsNewUser(page);
  });

  test("creates a subscription and shows its next renewal and monthly cost", async ({ page }) => {
    await page.goto("/subscriptions");

    await fillNewSubscription(page, { name: "Hosting", amount: "120", cycle: "Anual" });

    const row = subscriptionsTable(page).getByRole("row", { name: /Hosting/ });
    await expect(row).toContainText("120,00 USD");
    await expect(row).toContainText("Anual");
    await expect(row).toContainText(formatDate(nextRenewal(TODAY, "yearly", TODAY)));
    // RN-04: 120 por año son 10 por mes.
    await expect(row).toContainText("10,00 USD");
    await expect(row).toContainText("Activa");
  });

  test("updates the monthly and yearly totals of the active subscriptions", async ({ page }) => {
    await page.goto("/subscriptions");

    await fillNewSubscription(page, { name: "Netflix", amount: "10,99", cycle: "Mensual" });
    await expect(subscriptionsTable(page).getByRole("row", { name: /Netflix/ })).toBeVisible();
    await fillNewSubscription(page, { name: "Hosting", amount: "120", cycle: "Anual" });
    await expect(subscriptionsTable(page).getByRole("row", { name: /Hosting/ })).toBeVisible();

    const spending = page.getByRole("region", { name: "Gastos" });
    await expect(spending).toContainText(/Total mensual\s*20,99 USD/);
    await expect(spending).toContainText(/Total anual\s*251,88 USD/);
  });

  test("lists the subscriptions by next renewal", async ({ page }) => {
    await createSubscriptionByApi(page, {
      name: "Hosting",
      amountCents: 12_000,
      cycle: "yearly",
      startDate: TODAY,
    });
    await createSubscriptionByApi(page, {
      name: "Gimnasio",
      amountCents: 1_500,
      cycle: "weekly",
      startDate: TODAY,
    });
    await createSubscriptionByApi(page, {
      name: "Netflix",
      amountCents: 1_099,
      cycle: "monthly",
      startDate: TODAY,
    });

    await page.goto("/subscriptions");

    await expect(subscriptionsTable(page).getByRole("rowheader")).toHaveText([
      "Gimnasio",
      "Netflix",
      "Hosting",
    ]);
  });

  test("explains every reason a subscription is rejected", async ({ page }) => {
    await page.goto("/subscriptions");

    await fillNewSubscription(page, { name: " ", amount: "0", cycle: "Mensual" });

    await expect(formAlert(page)).toContainText("Poné un nombre.");
    await expect(formAlert(page)).toContainText("El importe tiene que ser mayor que 0.");
  });

  test("asks for the amount as a number", async ({ page }) => {
    await page.goto("/subscriptions");

    await fillNewSubscription(page, { name: "Netflix", amount: "diez", cycle: "Mensual" });

    await expect(formAlert(page)).toHaveText(
      "Escribí el importe como un número, por ejemplo 10,99.",
    );
  });

  test("filters the list by status", async ({ page }) => {
    await createSubscriptionByApi(page, {
      name: "Netflix",
      amountCents: 1_099,
      cycle: "monthly",
      startDate: TODAY,
    });
    const gymId = await createSubscriptionByApi(page, {
      name: "Gimnasio",
      amountCents: 1_500,
      cycle: "monthly",
      startDate: TODAY,
    });
    await page.request.post(`/api/subscriptions/${gymId}/status`, { data: { action: "cancel" } });

    await page.goto("/subscriptions");
    await page
      .getByRole("navigation", { name: "Filtrar por estado" })
      .getByRole("link", { name: "Canceladas" })
      .click();

    await expect(page).toHaveURL("/subscriptions?status=cancelled");
    await expect(subscriptionsTable(page).getByRole("rowheader")).toHaveText(["Gimnasio"]);
    await expect(subscriptionsTable(page)).toContainText("Cancelada");
  });

  test("explains the Free plan limit with the upgrade message (RF-12)", async ({ page }) => {
    for (const name of ["Uno", "Dos", "Tres", "Cuatro", "Cinco"]) {
      await createSubscriptionByApi(page, {
        name,
        amountCents: 100,
        cycle: "monthly",
        startDate: TODAY,
      });
    }

    await page.goto("/subscriptions");
    await fillNewSubscription(page, { name: "Seis", amount: "1", cycle: "Mensual" });

    await expect(formAlert(page)).toContainText(
      "El plan Free permite hasta 5 suscripciones activas.",
    );
    await expect(subscriptionsTable(page).getByRole("row", { name: /Seis/ })).toHaveCount(0);
  });

  test("shows a new account without subscriptions nor spending", async ({ page }) => {
    await page.goto("/subscriptions");

    await expect(page.getByRole("main")).toContainText("Todavía no cargaste suscripciones.");
    await expect(page.getByRole("region", { name: "Gastos" })).toContainText(
      "Todavía no tenés suscripciones activas.",
    );
  });

  test("never shows the subscriptions of another user (RNF-05)", async ({ page }) => {
    await createSubscriptionByApi(page, {
      name: "Netflix",
      amountCents: 1_099,
      cycle: "monthly",
      startDate: TODAY,
    });

    await loginAsNewUser(page, "beto");
    await page.goto("/subscriptions");

    await expect(page.getByRole("main")).toContainText("Todavía no cargaste suscripciones.");
    await expect(page.getByRole("main")).not.toContainText("Netflix");
  });
});
