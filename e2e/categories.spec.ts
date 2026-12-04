import { expect, type Page, test } from "@playwright/test";
import { toIsoDate } from "../src/domain/calendar-date";
import {
  createCategoryByApi,
  createSubscriptionByApi,
  loginAsNewUser,
  type NewSubscription,
  upgradeToPro,
} from "./support";

const TODAY = toIsoDate(new Date());

function monthly(name: string, categoryId?: string): NewSubscription {
  return { name, amountCents: 1000, cycle: "monthly", startDate: TODAY, categoryId };
}

/** El aviso de errores de la página. Next suma otro role="alert" fuera de main para anunciar cambios de ruta. */
function formAlert(page: Page) {
  return page.getByRole("main").getByRole("alert");
}

function newCategoryForm(page: Page) {
  return page.getByRole("region", { name: "Nueva categoría" });
}

function categoryList(page: Page) {
  return page.getByRole("list", { name: "Tus categorías" });
}

function subscriptionRow(page: Page, name: string) {
  return page.getByRole("row", { name: new RegExp(`^${name}\\b`) });
}

async function createCategoryInForm(page: Page, name: string) {
  await newCategoryForm(page).getByLabel("Nombre").fill(name);
  await newCategoryForm(page).getByRole("button", { name: "Crear" }).click();
}

test.describe("categories page (RF-10)", () => {
  test("reaches the categories page from the header", async ({ page }) => {
    await loginAsNewUser(page);
    await page.goto("/subscriptions");

    await page
      .getByRole("navigation", { name: "Principal" })
      .getByRole("link", { name: "Categorías" })
      .click();

    await expect(page).toHaveURL("/categories");
    await expect(page.getByRole("heading", { name: "Categorías", level: 1 })).toBeVisible();
  });

  test("sends a visitor without a session to the login page", async ({ page }) => {
    await page.goto("/categories");

    await expect(page).toHaveURL("/login");
  });

  test("tells a Free account that categories come with Pro", async ({ page }) => {
    await loginAsNewUser(page);

    await page.goto("/categories");

    await expect(page.getByRole("main")).toContainText("Las categorías son parte del plan Pro.");
    await expect(newCategoryForm(page)).toHaveCount(0);
    await page.getByRole("main").getByRole("link", { name: "Ver el plan Pro" }).click();
    await expect(page).toHaveURL("/billing");
  });
});

test.describe("managing categories in Pro (RF-10)", () => {
  test.beforeEach(async ({ page }) => {
    await loginAsNewUser(page);
    await upgradeToPro(page);
  });

  test("starts with an empty list", async ({ page }) => {
    await page.goto("/categories");

    await expect(page.getByRole("main")).toContainText("Todavía no creaste categorías.");
  });

  test("creates categories and lists them by name", async ({ page }) => {
    await page.goto("/categories");

    await createCategoryInForm(page, "Streaming");
    await expect(categoryList(page)).toContainText("Streaming");
    await expect(newCategoryForm(page).getByLabel("Nombre")).toHaveValue("");
    await createCategoryInForm(page, "Música");

    await expect(categoryList(page).getByRole("listitem")).toHaveCount(2);
    await expect(categoryList(page).getByRole("listitem").first()).toContainText("Música");
  });

  test("rejects an empty name", async ({ page }) => {
    await page.goto("/categories");

    await createCategoryInForm(page, "   ");

    await expect(formAlert(page)).toContainText("Poné un nombre.");
  });

  test("rejects a name longer than 40 characters", async ({ page }) => {
    await page.goto("/categories");

    await createCategoryInForm(page, "x".repeat(41));

    await expect(formAlert(page)).toContainText("El nombre admite hasta 40 caracteres.");
  });

  test("rejects a name that is already taken", async ({ page }) => {
    await createCategoryByApi(page, "Streaming");
    await page.goto("/categories");

    await createCategoryInForm(page, "streaming");

    await expect(formAlert(page)).toContainText("Ya tenés una categoría con ese nombre.");
    await expect(categoryList(page).getByRole("listitem")).toHaveCount(1);
  });

  test("renames a category", async ({ page }) => {
    await createCategoryByApi(page, "Streaming");
    await page.goto("/categories");

    await categoryList(page).getByRole("button", { name: "Renombrar Streaming" }).click();
    await categoryList(page).getByLabel("Nuevo nombre de Streaming").fill("Video");
    await categoryList(page).getByRole("button", { name: "Guardar" }).click();

    await expect(categoryList(page)).toContainText("Video");
    await expect(categoryList(page)).not.toContainText("Streaming");
    await page.reload();
    await expect(categoryList(page)).toContainText("Video");
  });

  test("keeps the name when the rename is cancelled", async ({ page }) => {
    await createCategoryByApi(page, "Streaming");
    await page.goto("/categories");

    await categoryList(page).getByRole("button", { name: "Renombrar Streaming" }).click();
    await categoryList(page).getByLabel("Nuevo nombre de Streaming").fill("Video");
    await categoryList(page).getByRole("button", { name: "Cancelar" }).click();

    await expect(categoryList(page)).toContainText("Streaming");
    await expect(categoryList(page).getByLabel("Nuevo nombre de Streaming")).toHaveCount(0);
  });

  test("explains why a rename is rejected", async ({ page }) => {
    await createCategoryByApi(page, "Streaming");
    await createCategoryByApi(page, "Música");
    await page.goto("/categories");

    await categoryList(page).getByRole("button", { name: "Renombrar Streaming" }).click();
    await categoryList(page).getByLabel("Nuevo nombre de Streaming").fill("Música");
    await categoryList(page).getByRole("button", { name: "Guardar" }).click();

    await expect(formAlert(page)).toContainText("Ya tenés una categoría con ese nombre.");
  });

  test("deletes an unused category after confirming", async ({ page }) => {
    await createCategoryByApi(page, "Streaming");
    await page.goto("/categories");
    page.on("dialog", (dialog) => void dialog.accept());

    await categoryList(page).getByRole("button", { name: "Borrar Streaming" }).click();

    await expect(page.getByRole("main")).toContainText("Todavía no creaste categorías.");
  });

  test("refuses to delete a category that has subscriptions", async ({ page }) => {
    const streaming = await createCategoryByApi(page, "Streaming");
    await createSubscriptionByApi(page, monthly("Netflix", streaming));
    await page.goto("/categories");
    page.on("dialog", (dialog) => void dialog.accept());

    await categoryList(page).getByRole("button", { name: "Borrar Streaming" }).click();

    await expect(formAlert(page)).toContainText(
      "Esa categoría tiene suscripciones. Sacáselas antes de borrarla.",
    );
    await expect(categoryList(page)).toContainText("Streaming");
  });
});

test.describe("categories on subscriptions (RF-07, RF-10)", () => {
  test.beforeEach(async ({ page }) => {
    await loginAsNewUser(page);
    await upgradeToPro(page);
  });

  test("assigns a category when creating a subscription", async ({ page }) => {
    await createCategoryByApi(page, "Streaming");
    await page.goto("/subscriptions");
    const form = page.getByRole("region", { name: "Nueva suscripción" });

    await form.getByLabel("Nombre").fill("Netflix");
    await form.getByLabel("Importe").fill("10,99");
    await form.getByLabel("Fecha de inicio").fill(TODAY);
    await form.getByLabel("Categoría").selectOption({ label: "Streaming" });
    await form.getByRole("button", { name: "Agregar" }).click();

    await expect(subscriptionRow(page, "Netflix")).toContainText("Streaming");
  });

  test("shows subscriptions without a category as such", async ({ page }) => {
    await createCategoryByApi(page, "Streaming");
    await createSubscriptionByApi(page, monthly("Netflix"));

    await page.goto("/subscriptions");

    await expect(subscriptionRow(page, "Netflix")).toContainText("Sin categoría");
  });

  test("changes and removes the category when editing", async ({ page }) => {
    const streaming = await createCategoryByApi(page, "Streaming");
    await createCategoryByApi(page, "Video");
    const id = await createSubscriptionByApi(page, monthly("Netflix", streaming));

    await page.goto(`/subscriptions/${id}/edit`);
    await expect(page.getByLabel("Categoría")).toHaveValue(streaming);
    await page.getByLabel("Categoría").selectOption({ label: "Video" });
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(page).toHaveURL("/subscriptions");
    await expect(subscriptionRow(page, "Netflix")).toContainText("Video");

    await page.goto(`/subscriptions/${id}/edit`);
    await page.getByLabel("Categoría").selectOption({ label: "Sin categoría" });
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(page).toHaveURL("/subscriptions");
    await expect(subscriptionRow(page, "Netflix")).toContainText("Sin categoría");
  });

  test("filters the list by category", async ({ page }) => {
    const streaming = await createCategoryByApi(page, "Streaming");
    await createSubscriptionByApi(page, monthly("Netflix", streaming));
    await createSubscriptionByApi(page, monthly("Gimnasio"));
    await page.goto("/subscriptions");
    const filter = page.getByRole("navigation", { name: "Filtrar por categoría" });

    await filter.getByRole("link", { name: "Streaming" }).click();

    await expect(page).toHaveURL(`/subscriptions?categoryId=${streaming}`);
    await expect(filter.getByRole("link", { name: "Streaming" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(subscriptionRow(page, "Netflix")).toBeVisible();
    await expect(subscriptionRow(page, "Gimnasio")).toHaveCount(0);

    await filter.getByRole("link", { name: "Todas las categorías" }).click();
    await expect(page).toHaveURL("/subscriptions");
    await expect(subscriptionRow(page, "Gimnasio")).toBeVisible();
  });

  test("keeps the category filter when filtering by status", async ({ page }) => {
    const streaming = await createCategoryByApi(page, "Streaming");
    await createSubscriptionByApi(page, monthly("Netflix", streaming));
    await page.goto(`/subscriptions?categoryId=${streaming}`);

    await page
      .getByRole("navigation", { name: "Filtrar por estado" })
      .getByRole("link", { name: "Pausadas" })
      .click();

    await expect(page).toHaveURL(`/subscriptions?status=paused&categoryId=${streaming}`);
    await expect(page.getByRole("main")).toContainText("No hay suscripciones con esos filtros.");
  });

  test("ignores a category in the URL that is not the user's", async ({ page }) => {
    await createSubscriptionByApi(page, monthly("Netflix"));

    await page.goto("/subscriptions?categoryId=not-mine");

    await expect(subscriptionRow(page, "Netflix")).toBeVisible();
  });
});

test.describe("categories in the Free plan (RF-12)", () => {
  test("hides the category picker and filter from a Free account", async ({ page }) => {
    await loginAsNewUser(page);
    await createSubscriptionByApi(page, monthly("Netflix"));

    await page.goto("/subscriptions");

    await expect(
      page.getByRole("region", { name: "Nueva suscripción" }).getByLabel("Categoría"),
    ).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "Filtrar por categoría" })).toHaveCount(0);
  });
});
