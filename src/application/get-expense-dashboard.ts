import { summarizeExpenses } from "@/domain/expense-summary";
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
export function makeGetExpenseDashboard({ subscriptions, categories }: GetExpenseDashboardDeps) {
  return async function getExpenseDashboard({
    userId,
  }: {
    userId: string;
  }): Promise<ExpenseDashboard> {
    // Las dos consultas son independientes; solo se traen las activas (RN-06).
    const [active, owned] = await Promise.all([
      subscriptions.findByUser(userId, { status: "active" }),
      categories.findByUser(userId),
    ]);
    const nameOf = new Map(owned.map((category) => [category.id, category.name]));

    return {
      currencies: summarizeExpenses(active).map((currency) => ({
        ...currency,
        categories: currency.categories.map((category) => ({
          categoryId: category.categoryId,
          name: category.categoryId === null ? null : (nameOf.get(category.categoryId) ?? null),
          monthlyCents: category.monthlyCents,
          yearlyCents: category.yearlyCents,
        })),
      })),
    };
  };
}
