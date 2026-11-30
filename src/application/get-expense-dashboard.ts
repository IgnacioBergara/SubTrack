import type { CategoryRepository } from "./ports/category-repository";
import type { SubscriptionRepository } from "./ports/subscription-repository";

export interface DashboardCategory {
  /** null agrupa las suscripciones sin categoría. */
  categoryId: string | null;
  /** Nombre de la categoría; null para "sin categoría". */
  name: string | null;
  monthlyCents: number;
  yearlyCents: number;
}

export interface DashboardCurrency {
  currency: string;
  monthlyCents: number;
  yearlyCents: number;
  categories: DashboardCategory[];
}

export interface ExpenseDashboard {
  /** Un bloque por moneda: los importes no se convierten. */
  currencies: DashboardCurrency[];
}

export interface GetExpenseDashboardDeps {
  subscriptions: SubscriptionRepository;
  categories: CategoryRepository;
}

/** RF-11: el panel de gastos del usuario, con los nombres de sus categorías. */
export function makeGetExpenseDashboard(_deps: GetExpenseDashboardDeps) {
  return async function getExpenseDashboard(_input: { userId: string }): Promise<ExpenseDashboard> {
    throw new Error("Not implemented");
  };
}
