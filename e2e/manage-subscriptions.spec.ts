import { expect, type Page, test } from "@playwright/test";
import { toIsoDate } from "../src/domain/calendar-date";
import { createSubscriptionByApi, loginAsNewUser, type NewSubscription } from "./support";

const TODAY = toIsoDate(new Date());

function netflix(overrides: Partial<NewSubscription> = {}): NewSubscription {
  return { name: "Netflix", amountCents: 1_099, cycle: "monthly", startDate: TODAY, ...overrides };
}

function row(page: Page, name: string) {
  return page.getByRole("table", { name: "Tus suscripciones" }).getByRole("row", { name });
}

function pageAlert(page: Page) {
  return page.getByRole("main").getByRole("alert");
}

/** Acepta (o rechaza) el próximo pedido de confirmación del navegador. */
function answerNextConfirm(page: Page, accept: boolean) {
  page.once("dialog", (dialog) => (accept ? dialog.accept() : dialog.dismiss()));
}

test.describe("managing subscriptions (RF-08, RF-09)", () => {
  test.beforeEach(async ({ page }) => {
    await loginAsNewUser(page);
  });

  test("pauses and resumes a subscription", async ({ page }) => {
    await createSubscriptionByApi(page, netflix());
    await page.goto("/subscriptions");

    await row(page, "Netflix").getByRole("button", { name: "Pausar" }).click();
    await expect(row(page, "Netflix")).toContainText("Pausada");
    await expect(row(page, "Netflix")).toContainText("No se renueva");

    await row(page, "Netflix").getByRole("button", { name: "Reanudar" }).click();
    await expect(row(page, "Netflix")).toContainText("Activa");
  });

  test("cancels after confirming, and cancelling is final", async ({ page }) => {
    await createSubscriptionByApi(page, netflix());
    await page.goto("/subscriptions");

    answerNextConfirm(page, true);
    await row(page, "Netflix").getByRole("button", { name: "Cancelar" }).click();

    await expect(row(page, "Netflix")).toContainText("Cancelada");
    await expect(
      row(page, "Netflix").getByRole("button", { name: /Pausar|Reanudar|Cancelar/ }),
    ).toHaveCount(0);
  });

  test("keeps the subscription active when the cancellation is not confirmed", async ({ page }) => {
    await createSubscriptionByApi(page, netflix());
    await page.goto("/subscriptions");

    answerNextConfirm(page, false);
    await row(page, "Netflix").getByRole("button", { name: "Cancelar" }).click();

    await expect(row(page, "Netflix")).toContainText("Activa");
  });

  test("deletes a subscription after confirming", async ({ page }) => {
    await createSubscriptionByApi(page, netflix());
    await page.goto("/subscriptions");

    answerNextConfirm(page, true);
    await row(page, "Netflix").getByRole("button", { name: "Borrar" }).click();

    await expect(page.getByRole("main")).toContainText("Todavía no cargaste suscripciones.");
    await expect(page.getByRole("region", { name: "Gastos" })).toContainText(
      "Todavía no tenés suscripciones activas.",
    );
  });

  test("edits a subscription from the list", async ({ page }) => {
    const id = await createSubscriptionByApi(page, netflix());
    await page.goto("/subscriptions");

    await row(page, "Netflix").getByRole("link", { name: "Editar" }).click();
    await expect(page).toHaveURL(`/subscriptions/${id}/edit`);
    await expect(page.getByLabel("Nombre")).toHaveValue("Netflix");
    await expect(page.getByLabel("Importe")).toHaveValue("10,99");
    await expect(page.getByLabel("Ciclo")).toHaveValue("monthly");
    await expect(page.getByLabel("Fecha de inicio")).toHaveValue(TODAY);

    await page.getByLabel("Nombre").fill("Netflix Premium");
    await page.getByLabel("Importe").fill("15,99");
    await page.getByRole("button", { name: "Guardar cambios" }).click();

    await expect(page).toHaveURL("/subscriptions");
    await expect(row(page, "Netflix Premium")).toContainText("15,99 USD");
  });

  test("explains why an edit is rejected and keeps the form", async ({ page }) => {
    const id = await createSubscriptionByApi(page, netflix());
    await page.goto(`/subscriptions/${id}/edit`);

    await page.getByLabel("Nombre").fill(" ");
    await page.getByRole("button", { name: "Guardar cambios" }).click();

    await expect(pageAlert(page)).toHaveText("Poné un nombre.");
    await expect(page).toHaveURL(`/subscriptions/${id}/edit`);
  });

  test("explains the Free plan limit when resuming (RF-12)", async ({ page }) => {
    const firstId = await createSubscriptionByApi(page, netflix({ name: "Uno" }));
    for (const name of ["Dos", "Tres", "Cuatro", "Cinco"]) {
      await createSubscriptionByApi(page, netflix({ name }));
    }
    await page.request.post(`/api/subscriptions/${firstId}/status`, { data: { action: "pause" } });
    await createSubscriptionByApi(page, netflix({ name: "Seis" }));
    await page.goto("/subscriptions");

    await row(page, "Uno").getByRole("button", { name: "Reanudar" }).click();

    await expect(pageAlert(page)).toContainText(
      "El plan Free permite hasta 5 suscripciones activas.",
    );
    await expect(row(page, "Uno")).toContainText("Pausada");
  });

  test("does not open the edit page of another user's subscription (RNF-05)", async ({ page }) => {
    const id = await createSubscriptionByApi(page, netflix());

    await loginAsNewUser(page, "beto");
    const response = await page.goto(`/subscriptions/${id}/edit`);

    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "No encontramos esa página" })).toBeVisible();
  });

  test("sends a visitor without a session from the edit page to the login", async ({ page }) => {
    const id = await createSubscriptionByApi(page, netflix());
    await page.request.post("/api/auth/logout");

    await page.goto(`/subscriptions/${id}/edit`);

    await expect(page).toHaveURL("/login");
  });
});
