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
export function summarizeExpenses(_items: readonly ExpenseItem[]): CurrencyExpense[] {
  throw new Error("Not implemented");
}
