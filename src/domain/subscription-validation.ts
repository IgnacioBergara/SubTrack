import { type BillingCycle, isBillingCycle } from "./billing-cycle";
import { isIsoDate } from "./calendar-date";

/** Formato de un código ISO 4217. No se valida contra la lista: la moneda no se convierte. */
const CURRENCY_PATTERN = /^[A-Z]{3}$/;

/** Datos sin validar, tal como llegan desde afuera del dominio. */
export interface SubscriptionInput {
  name: string;
  amountCents: number;
  cycle: string;
  /** Fecha ISO `YYYY-MM-DD` del primer cobro; las renovaciones se cuentan desde acá. */
  startDate: string;
  /** Código ISO 4217 (USD, UYU…). Se guarda pero no se convierte. */
  currency: string;
}

export interface ValidSubscription {
  name: string;
  amountCents: number;
  cycle: BillingCycle;
  startDate: string;
  currency: string;
}

export type SubscriptionValidationError =
  | "NAME_REQUIRED"
  | "AMOUNT_NOT_POSITIVE"
  | "AMOUNT_NOT_INTEGER"
  | "CYCLE_INVALID"
  | "START_DATE_INVALID"
  | "CURRENCY_INVALID";

export type SubscriptionValidationResult =
  | { ok: true; value: ValidSubscription }
  | { ok: false; errors: SubscriptionValidationError[] };

/**
 * RF-03 / RN-05: valida nombre, importe, ciclo, fecha de inicio y moneda,
 * y devuelve todos los errores juntos.
 */
export function validateSubscription(input: SubscriptionInput): SubscriptionValidationResult {
  const errors: SubscriptionValidationError[] = [];
  const name = input.name.trim();

  if (name === "") errors.push("NAME_REQUIRED");

  if (!Number.isInteger(input.amountCents)) errors.push("AMOUNT_NOT_INTEGER");
  else if (input.amountCents <= 0) errors.push("AMOUNT_NOT_POSITIVE");

  const cycle = isBillingCycle(input.cycle) ? input.cycle : undefined;
  if (cycle === undefined) errors.push("CYCLE_INVALID");

  if (!isIsoDate(input.startDate)) errors.push("START_DATE_INVALID");

  const currency = input.currency.trim().toUpperCase();
  if (!CURRENCY_PATTERN.test(currency)) errors.push("CURRENCY_INVALID");

  if (cycle === undefined || errors.length > 0) return { ok: false, errors };

  return {
    ok: true,
    value: { name, amountCents: input.amountCents, cycle, startDate: input.startDate, currency },
  };
}
