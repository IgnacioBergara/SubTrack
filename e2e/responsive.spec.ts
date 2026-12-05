import { expect, type Page, test } from "@playwright/test";
import { loginAsNewUser } from "./support";

/** Un celular angosto. RNF-12 / WCAG 1.4.10: a 320 px CSS el contenido no debe pedir scroll horizontal. */
const PHONE = { width: 320, height: 640 };

const PAGES_WITH_SESSION = ["/subscriptions", "/categories", "/billing", "/account"];
const NAV_LINKS = ["Mis suscripciones", "Categorías", "Plan", "Cuenta"];

/** El documento entra en el ancho de la ventana: no hay scroll horizontal. */
async function expectNoHorizontalScroll(page: Page) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
}

test.describe("narrow screens (RNF-12)", () => {
  test.use({ viewport: PHONE });

  test.beforeEach(async ({ page }) => {
    await loginAsNewUser(page);
  });

  for (const path of PAGES_WITH_SESSION) {
    test(`${path} fits the screen without horizontal scroll`, async ({ page }) => {
      await page.goto(path);

      await expectNoHorizontalScroll(page);
    });
  }

  test("keeps every header link and the logout button on screen", async ({ page }) => {
    await page.goto("/subscriptions");
    const nav = page.getByRole("navigation", { name: "Principal" });

    for (const name of NAV_LINKS) {
      await expect(nav.getByRole("link", { name })).toBeInViewport({ ratio: 1 });
    }
    await expect(page.getByRole("button", { name: "Cerrar sesión" })).toBeInViewport({
      ratio: 1,
    });
  });

  test("still navigates from the header", async ({ page }) => {
    await page.goto("/subscriptions");

    await page
      .getByRole("navigation", { name: "Principal" })
      .getByRole("link", { name: "Cuenta" })
      .click();

    await expect(page).toHaveURL("/account");
  });
});
