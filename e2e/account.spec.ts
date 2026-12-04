import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { toIsoDate } from "../src/domain/calendar-date";
import { FAKE_STRIPE_PORT } from "../tests/e2e/environment";
import { createSubscriptionByApi, loginAsNewUser, PASSWORD } from "./support";

const TODAY = toIsoDate(new Date());
const FAKE_CHECKOUT = new RegExp(`^http://localhost:${FAKE_STRIPE_PORT}/pay/`);

/** El aviso de errores de la página. Next suma otro role="alert" fuera de main para anunciar cambios de ruta. */
function formAlert(page: Page) {
  return page.getByRole("main").getByRole("alert");
}

function alertsSection(page: Page) {
  return page.getByRole("region", { name: "Avisos de renovación" });
}

function deleteSection(page: Page) {
  return page.getByRole("region", { name: "Borrar la cuenta" });
}

/** Pasa la cuenta a Pro por el checkout del doble de Stripe (ADR 0012). */
async function upgradeToPro(page: Page) {
  await page.goto("/billing");
  await page.getByRole("button", { name: "Pasar a Pro" }).click();
  await expect(page).toHaveURL(FAKE_CHECKOUT);
  await page.getByRole("button", { name: "Pagar" }).click();
  await expect(page).toHaveURL("/billing?checkout=success");
}

test.describe("account page (RF-14, RF-15, RF-16)", () => {
  test("reaches the account page from the header", async ({ page }) => {
    await loginAsNewUser(page);
    await page.goto("/subscriptions");

    await page
      .getByRole("navigation", { name: "Principal" })
      .getByRole("link", { name: "Cuenta" })
      .click();

    await expect(page).toHaveURL("/account");
    await expect(page.getByRole("heading", { name: "Cuenta", level: 1 })).toBeVisible();
  });

  test("shows the email of the account", async ({ page }) => {
    const email = await loginAsNewUser(page);

    await page.goto("/account");

    await expect(page.getByRole("main")).toContainText(email);
  });

  test("sends a visitor without a session to the login page", async ({ page }) => {
    await page.goto("/account");

    await expect(page).toHaveURL("/login");
  });
});

test.describe("renewal alert settings (RF-14, RN-09)", () => {
  test.beforeEach(async ({ page }) => {
    await loginAsNewUser(page);
  });

  test("starts at 3 days and keeps a new value after reloading", async ({ page }) => {
    await page.goto("/account");
    const days = alertsSection(page).getByLabel("Días de aviso");
    await expect(days).toHaveValue("3");

    await days.fill("7");
    await alertsSection(page).getByRole("button", { name: "Guardar" }).click();

    await expect(alertsSection(page).getByRole("status")).toContainText("Guardado.");
    await page.reload();
    await expect(alertsSection(page).getByLabel("Días de aviso")).toHaveValue("7");
  });

  test.describe("rejects a value outside 1 to 30 days", () => {
    for (const value of ["0", "31", "2,5", "siete"]) {
      test(`rejects "${value}"`, async ({ page }) => {
        await page.goto("/account");

        await alertsSection(page).getByLabel("Días de aviso").fill(value);
        await alertsSection(page).getByRole("button", { name: "Guardar" }).click();

        await expect(formAlert(page)).toContainText("Elegí un número entero de días entre 1 y 30.");
        await page.reload();
        await expect(alertsSection(page).getByLabel("Días de aviso")).toHaveValue("3");
      });
    }
  });

  test("tells a Free account that alerts come with Pro", async ({ page }) => {
    await page.goto("/account");

    await expect(alertsSection(page)).toContainText(
      "Los avisos por email llegan solo con el plan Pro.",
    );
    await alertsSection(page).getByRole("link", { name: "Ver el plan Pro" }).click();
    await expect(page).toHaveURL("/billing");
  });

  test("tells a Pro account that alerts are on", async ({ page }) => {
    await upgradeToPro(page);

    await page.goto("/account");

    await expect(alertsSection(page)).toContainText("Los avisos por email están activos.");
    await expect(alertsSection(page).getByRole("link", { name: "Ver el plan Pro" })).toHaveCount(0);
  });
});

test.describe("CSV export (RF-15)", () => {
  test("downloads the subscriptions as a CSV file", async ({ page }) => {
    await loginAsNewUser(page);
    await createSubscriptionByApi(page, {
      name: "Netflix",
      amountCents: 1099,
      cycle: "monthly",
      startDate: TODAY,
    });
    await page.goto("/account");

    const downloading = page.waitForEvent("download");
    await page.getByRole("link", { name: "Descargar CSV" }).click();
    const download = await downloading;

    expect(download.suggestedFilename()).toBe(`subtrack-suscripciones-${TODAY}.csv`);
    const csv = await readFile(await download.path(), "utf-8");
    expect(csv).toContain("Netflix");
  });
});

test.describe("account deletion (RF-16)", () => {
  test("rejects a wrong password and keeps the account", async ({ page }) => {
    await loginAsNewUser(page);
    await page.goto("/account");
    page.on("dialog", (dialog) => void dialog.accept());

    await deleteSection(page).getByLabel("Contraseña actual").fill("not-my-password");
    await deleteSection(page).getByRole("button", { name: "Borrar mi cuenta" }).click();

    await expect(formAlert(page)).toContainText("La contraseña no es correcta.");
    await page.reload();
    await expect(page).toHaveURL("/account");
  });

  test("keeps the account when the confirmation is dismissed", async ({ page }) => {
    await loginAsNewUser(page);
    await page.goto("/account");
    page.on("dialog", (dialog) => void dialog.dismiss());

    await deleteSection(page).getByLabel("Contraseña actual").fill(PASSWORD);
    await deleteSection(page).getByRole("button", { name: "Borrar mi cuenta" }).click();

    await page.reload();
    await expect(page).toHaveURL("/account");
  });

  test("deletes the account and its data, then the credentials stop working", async ({ page }) => {
    const email = await loginAsNewUser(page);
    await page.goto("/account");
    page.on("dialog", (dialog) => void dialog.accept());

    await deleteSection(page).getByLabel("Contraseña actual").fill(PASSWORD);
    await deleteSection(page).getByRole("button", { name: "Borrar mi cuenta" }).click();

    await expect(page).toHaveURL("/login?account=deleted");
    await expect(page.getByRole("status")).toContainText(
      "Tu cuenta y todos sus datos se borraron.",
    );

    const login = await page.request.post("/api/auth/login", {
      data: { email, password: PASSWORD },
    });
    expect(login.status()).toBe(401);
  });

  test("deletes a Pro account, cancelling its Stripe subscription first", async ({ page }) => {
    await loginAsNewUser(page);
    await upgradeToPro(page);
    await page.goto("/account");
    page.on("dialog", (dialog) => void dialog.accept());

    await deleteSection(page).getByLabel("Contraseña actual").fill(PASSWORD);
    await deleteSection(page).getByRole("button", { name: "Borrar mi cuenta" }).click();

    await expect(page).toHaveURL("/login?account=deleted");
  });
});
