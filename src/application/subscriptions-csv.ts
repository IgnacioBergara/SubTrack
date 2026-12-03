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
  const lines = [SUBSCRIPTIONS_CSV_HEADER, ...rows.map(toCells)].map((cells) =>
    cells.map(toCsvField).join(","),
  );
  return lines.map((line) => `${line}\r\n`).join("");
}

function toCells(row: SubscriptionCsvRow): string[] {
  return [
    row.name,
    row.categoryName ?? "",
    toUnits(row.amountCents),
    row.currency,
    row.cycle,
    row.startDate,
    row.nextRenewal ?? "",
    toUnits(row.monthlyCostCents),
    row.status,
  ];
}

/** 123405 → "1234.05". Los importes son enteros no negativos (ADR 0003). */
function toUnits(cents: number): string {
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
}

/** Lo que una planilla interpretaría como fórmula si una celda empieza así. */
const FORMULA_START = /^[=+\-@\t\r]/;
/** Lo que obliga a encerrar el campo entre comillas (RFC 4180). */
const NEEDS_QUOTES = /[",\r\n]/;

function toCsvField(value: string): string {
  // Un apóstrofo adelante hace que la planilla lo muestre como texto y no lo ejecute.
  const safe = FORMULA_START.test(value) ? `'${value}` : value;
  return NEEDS_QUOTES.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}
