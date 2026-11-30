import { monthlyEquivalentCents, yearlyEquivalentCents } from "./monthly-cost";
import type { Subscription } from "./subscription";

/** Lo que el resumen necesita de cada suscripción. */
export type ExpenseItem = Pick<
  Subscription,
  "amountCents" | "cycle" | "currency" | "status" | "categoryId"
>;

export interface CategoryExpense {
  /** null agrupa las suscripciones sin categoría. */
  categoryId: string | null;
  monthlyCents: number;
  yearlyCents: number;
}

/** Totales de una moneda: no se suman monedas distintas porque no se convierten. */
export interface CurrencyExpense {
  currency: string;
  monthlyCents: number;
  yearlyCents: number;
  /** De mayor a menor gasto mensual. */
  categories: CategoryExpense[];
}

/**
 * RF-11 / RN-06: total mensual, total anual y desglose por categoría de las suscripciones
 * activas, separado por moneda.
 */
export function summarizeExpenses(items: readonly ExpenseItem[]): CurrencyExpense[] {
  // moneda → categoría → acumulado. Map conserva null como clave propia.
  const byCurrency = new Map<string, Map<string | null, CategoryExpense>>();

  for (const item of items) {
    if (item.status !== "active") continue;

    const categories = byCurrency.get(item.currency) ?? new Map();
    byCurrency.set(item.currency, categories);

    const expense = categories.get(item.categoryId) ?? {
      categoryId: item.categoryId,
      monthlyCents: 0,
      yearlyCents: 0,
    };
    // El mensual de cada suscripción ya viene redondeado, igual que en el listado.
    expense.monthlyCents += monthlyEquivalentCents(item.amountCents, item.cycle);
    expense.yearlyCents += yearlyEquivalentCents(item.amountCents, item.cycle);
    categories.set(item.categoryId, expense);
  }

  return [...byCurrency.entries()]
    .sort(([a], [b]) => compareText(a, b))
    .map(([currency, categoriesById]) => {
      const categories = [...categoriesById.values()].sort(byMonthlyCostDesc);
      return {
        currency,
        // Los totales son la suma de las categorías, así cuadran al centavo.
        monthlyCents: sum(categories, "monthlyCents"),
        yearlyCents: sum(categories, "yearlyCents"),
        categories,
      };
    });
}

/** Mayor gasto primero; a igual gasto, "sin categoría" al final. */
function byMonthlyCostDesc(a: CategoryExpense, b: CategoryExpense): number {
  return (
    b.monthlyCents - a.monthlyCents || Number(a.categoryId === null) - Number(b.categoryId === null)
  );
}

function sum(categories: CategoryExpense[], key: "monthlyCents" | "yearlyCents"): number {
  return categories.reduce((total, category) => total + category[key], 0);
}

function compareText(a: string, b: string): number {
  return Number(a > b) - Number(a < b);
}
