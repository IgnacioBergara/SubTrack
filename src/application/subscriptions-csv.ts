import type { SubscriptionView } from "./subscription-view";

/** RF-15: una fila del CSV es la vista del listado más el nombre de su categoría. */
export type SubscriptionCsvRow = SubscriptionView & { categoryName: string | null };

/** RF-15: las columnas del listado que le sirven al usuario, sin ids internos. */
export const SUBSCRIPTIONS_CSV_HEADER = [
  "name",
  "category",
  "amount",
  "currency",
  "cycle",
  "startDate",
  "nextRenewal",
  "monthlyCost",
  "status",
] as const;

/**
 * RF-15: arma el CSV (RFC 4180, líneas CRLF) de las suscripciones, en el orden recibido.
 * Los importes van en unidades con punto decimal ("10.99"), que cualquier planilla entiende.
 */
export function toSubscriptionsCsv(rows: SubscriptionCsvRow[]): string {
  // Pendiente (RF-15)
  void rows;
  throw new Error("Not implemented");
}
