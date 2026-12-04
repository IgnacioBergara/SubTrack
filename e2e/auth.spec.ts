import { expect, type Page, test } from "@playwright/test";
import { PASSWORD, registerByApi, uniqueEmail } from "./support";

async function fillCredentials(page: Page, email: string, password = PASSWORD) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Contraseña").fill(password);
}

/** El aviso de errores del formulario. Next suma otro role="alert" fuera de main para anunciar cambios de ruta. */
function formAlert(page: Page) {
  return page.getByRole("main").getByRole("alert");
}

test.describe("registration and login (RF-04, RF-05)", () => {
  test("registers and lands on the subscriptions page logged in", async ({ page }) => {
    await page.goto("/register");
    await fillCredentials(page, uniqueEmail());
    await page.getByRole("button", { name: "Crear cuenta" }).click();

    await expect(page).toHaveURL("/subscriptions");
    await expect(page.getByRole("heading", { name: "Mis suscripciones" })).toBeVisible();
  });

  test("explains every reason a registration is rejected", async ({ page }) => {
    await page.goto("/register");
    await fillCredentials(page, "ana", "corta");
    await page.getByRole("button", { name: "Crear cuenta" }).click();

    const alert = formAlert(page);
    await expect(alert).toContainText("El email no es válido.");
    await expect(alert).toContainText("La contraseña debe tener al menos 8 caracteres.");
    await expect(page).toHaveURL("/register");
  });

  test("rejects an email that is already registered", async ({ page, request }) => {
    const email = uniqueEmail();
    await registerByApi(request, email);

    await page.goto("/register");
    await fillCredentials(page, email);
    await page.getByRole("button", { name: "Crear cuenta" }).click();

    await expect(formAlert(page)).toHaveText("Ya existe una cuenta con ese email.");
  });

  test("logs in with an existing account", async ({ page, request }) => {
    const email = uniqueEmail();
    await registerByApi(request, email);

    await page.goto("/login");
    await fillCredentials(page, email);
    await page.getByRole("button", { name: "Iniciar sesión" }).click();

    await expect(page).toHaveURL("/subscriptions");
  });

  test("rejects wrong credentials without saying which one failed", async ({ page, request }) => {
    const email = uniqueEmail();
    await registerByApi(request, email);

    await page.goto("/login");
    await fillCredentials(page, email, "not-my-pass");
    await page.getByRole("button", { name: "Iniciar sesión" }).click();

    await expect(formAlert(page)).toHaveText("Email o contraseña incorrectos.");
    await expect(page).toHaveURL("/login");
  });

  test("links the login and registration pages", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("link", { name: "Crear una cuenta" }).click();
    await expect(page).toHaveURL("/register");

    await page.getByRole("link", { name: "Iniciar sesión" }).click();
    await expect(page).toHaveURL("/login");
  });

  test("sends a visitor without a session to the login page", async ({ page }) => {
    await page.goto("/subscriptions");

    await expect(page).toHaveURL("/login");
  });

  test("sends the home page to the subscriptions of a logged-in user", async ({ page }) => {
    await page.goto("/register");
    await fillCredentials(page, uniqueEmail());
    await page.getByRole("button", { name: "Crear cuenta" }).click();
    await expect(page).toHaveURL("/subscriptions");

    await page.goto("/");

    await expect(page).toHaveURL("/subscriptions");
  });

  test("logs out and closes the session", async ({ page }) => {
    await page.goto("/register");
    await fillCredentials(page, uniqueEmail());
    await page.getByRole("button", { name: "Crear cuenta" }).click();
    await expect(page).toHaveURL("/subscriptions");

    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(page).toHaveURL("/login");

    await page.goto("/subscriptions");
    await expect(page).toHaveURL("/login");
  });

  test("can be completed with the keyboard alone (RNF-12)", async ({ page }) => {
    await page.goto("/register");
    await page.getByLabel("Email").focus();
    await page.keyboard.type(uniqueEmail());
    await page.keyboard.press("Tab");
    await page.keyboard.type(PASSWORD);
    await page.keyboard.press("Enter");

    await expect(page).toHaveURL("/subscriptions");
  });
});
