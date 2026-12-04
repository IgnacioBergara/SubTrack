import { type APIRequestContext, expect, type Page } from "@playwright/test";
import { FAKE_STRIPE_PORT } from "../tests/e2e/environment";

export const PASSWORD = "s3cret-pass";

/** Un email que ningún otro test usa, para no depender del orden ni limpiar la base. */
export function uniqueEmail(name = "ana"): string {
  return `${name}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

/** Crea una cuenta por la API, para los tests que no prueban el registro. */
export async function registerByApi(request: APIRequestContext, email: string): Promise<void> {
  const response = await request.post("/api/auth/register", {
    data: { email, password: PASSWORD },
  });
  if (response.status() !== 201) {
    throw new Error(`Could not register ${email}: ${response.status()}`);
  }
}

/**
 * Crea una cuenta nueva e inicia sesión por la API. `page.request` comparte las cookies
 * con el navegador, así la página queda con la sesión abierta.
 */
export async function loginAsNewUser(page: Page, name = "ana"): Promise<string> {
  const email = uniqueEmail(name);
  await registerByApi(page.request, email);
  const response = await page.request.post("/api/auth/login", {
    data: { email, password: PASSWORD },
  });
  if (!response.ok()) throw new Error(`Could not log in ${email}: ${response.status()}`);
  return email;
}

export interface NewSubscription {
  name: string;
  amountCents: number;
  cycle: "weekly" | "monthly" | "quarterly" | "yearly";
  startDate: string;
  currency?: string;
  categoryId?: string;
}

/** Crea una suscripción por la API, para preparar los tests. Devuelve su id. */
export async function createSubscriptionByApi(
  page: Page,
  { currency = "USD", ...subscription }: NewSubscription,
): Promise<string> {
  const response = await page.request.post("/api/subscriptions", {
    data: { ...subscription, currency },
  });
  if (response.status() !== 201) {
    throw new Error(`Could not create ${subscription.name}: ${response.status()}`);
  }
  const { subscription: created } = (await response.json()) as { subscription: { id: string } };
  return created.id;
}

/** Crea una categoría por la API (requiere Pro). Devuelve su id. */
export async function createCategoryByApi(page: Page, name: string): Promise<string> {
  const response = await page.request.post("/api/categories", { data: { name } });
  if (response.status() !== 201) {
    throw new Error(`Could not create category ${name}: ${response.status()}`);
  }
  const { category } = (await response.json()) as { category: { id: string } };
  return category.id;
}

const FAKE_CHECKOUT = new RegExp(`^http://localhost:${FAKE_STRIPE_PORT}/pay/`);

/** Pasa la cuenta a Pro por el checkout del doble de Stripe (ADR 0012). */
export async function upgradeToPro(page: Page): Promise<void> {
  await page.goto("/billing");
  await page.getByRole("button", { name: "Pasar a Pro" }).click();
  await expect(page).toHaveURL(FAKE_CHECKOUT);
  await page.getByRole("button", { name: "Pagar" }).click();
  await expect(page).toHaveURL("/billing?checkout=success");
}
