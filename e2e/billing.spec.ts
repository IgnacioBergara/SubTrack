import { expect, type Page, test } from "@playwright/test";
import { toIsoDate } from "../src/domain/calendar-date";
import { FAKE_STRIPE_PORT } from "../tests/e2e/environment";
import { createSubscriptionByApi, loginAsNewUser } from "./support";

const TODAY = toIsoDate(new Date());
const FAKE_CHECKOUT = new RegExp(`^http://localhost:${FAKE_STRIPE_PORT}/pay/`);

async function goToCheckout(page: Page) {
  await page.goto("/billing");
  await page.getByRole("button", { name: "Pasar a Pro" }).click();
  await expect(page).toHaveURL(FAKE_CHECKOUT);
}

test.describe("upgrade to Pro (RF-12, RF-13)", () => {
  test.beforeEach(async ({ page }) => {
    await loginAsNewUser(page);
  });

  test("pays the Pro plan in the test checkout and lifts the Free limit", async ({ page }) => {
    for (const name of ["Uno", "Dos", "Tres", "Cuatro", "Cinco"]) {
      await createSubscriptionByApi(page, {
        name,
        amountCents: 100,
        cycle: "monthly",
        startDate: TODAY,
      });
    }
    await page.goto("/billing");
    await expect(page.getByRole("main")).toContainText("Tu plan: Free");
    await expect(page.getByRole("main")).toContainText("Hasta 5 suscripciones activas.");

    await goToCheckout(page);
    await page.getByRole("button", { name: "Pagar" }).click();

    await expect(page).toHaveURL("/billing?checkout=success");
    await expect(page.getByRole("status")).toContainText("¡Listo! Ya tenés Pro.");
    await expect(page.getByRole("main")).toContainText("Tu plan: Pro");

    // Sin límite: la sexta suscripción activa se crea.
    const sixth = await page.request.post("/api/subscriptions", {
      data: {
        name: "Seis",
        amountCents: 100,
        cycle: "monthly",
        startDate: TODAY,
        currency: "USD",
      },
    });
    expect(sixth.status()).toBe(201);
  });

  test("comes back without charging when the checkout is cancelled", async ({ page }) => {
    await goToCheckout(page);
    await page.getByRole("link", { name: "Volver sin pagar" }).click();

    await expect(page).toHaveURL("/billing?checkout=cancelled");
    await expect(page.getByRole("status")).toContainText("No se hizo ningún cobro.");
    await expect(page.getByRole("main")).toContainText("Tu plan: Free");
  });

  test("does not offer the upgrade to a Pro account", async ({ page }) => {
    await goToCheckout(page);
    await page.getByRole("button", { name: "Pagar" }).click();
    await expect(page).toHaveURL("/billing?checkout=success");

    await page.goto("/billing");

    await expect(page.getByRole("main")).toContainText("Sin límite de suscripciones.");
    await expect(page.getByRole("button", { name: "Pasar a Pro" })).toHaveCount(0);
  });

  test("reaches the plan page from the header", async ({ page }) => {
    await page.goto("/subscriptions");

    await page
      .getByRole("navigation", { name: "Principal" })
      .getByRole("link", { name: "Plan" })
      .click();

    await expect(page).toHaveURL("/billing");
    await expect(page.getByRole("heading", { name: "Plan" })).toBeVisible();
  });

  test("reaches the plan page from the Free limit message", async ({ page }) => {
    for (const name of ["Uno", "Dos", "Tres", "Cuatro", "Cinco"]) {
      await createSubscriptionByApi(page, {
        name,
        amountCents: 100,
        cycle: "monthly",
        startDate: TODAY,
      });
    }
    await page.goto("/subscriptions");
    const form = page.getByRole("region", { name: "Nueva suscripción" });
    await form.getByLabel("Nombre").fill("Seis");
    await form.getByLabel("Importe").fill("1");
    await form.getByLabel("Fecha de inicio").fill(TODAY);
    await form.getByRole("button", { name: "Agregar" }).click();

    await page
      .getByRole("main")
      .getByRole("alert")
      .getByRole("link", { name: "Ver el plan Pro" })
      .click();

    await expect(page).toHaveURL("/billing");
  });

  test("sends a visitor without a session to the login page", async ({ page }) => {
    await page.request.post("/api/auth/logout");

    await page.goto("/billing");

    await expect(page).toHaveURL("/login");
  });
});
